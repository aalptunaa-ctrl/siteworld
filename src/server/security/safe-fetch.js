/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import zlib from "node:zlib";

import { Agent, request } from "undici";

import { assertUrlAllowed, createGuardedLookup, publicInternetGuard, UnsafeUrlError } from "./ssrf.js";

/**
 * The only way server code fetches a user-supplied URL.
 *
 * - URL policy checked before every hop (scheme, port, credentials, literal IP)
 * - DNS answers checked at connect time by the agent's lookup
 * - redirects followed manually, each target re-validated, chain recorded
 * - response size capped (compressed and decompressed), time limited
 */

const agents = new WeakMap();
function agentFor(guard) {
  let agent = agents.get(guard);
  if (!agent) {
    agent = new Agent({
      connect: { lookup: createGuardedLookup(guard), timeout: 10_000 },
      headersTimeout: 15_000,
      bodyTimeout: 20_000,
      keepAliveTimeout: 4_000,
      connections: 16,
    });
    agents.set(guard, agent);
  }
  return agent;
}

/**
 * @param {string} input
 * @param {{ guard?: object, userAgent?: string, timeoutMs?: number, maxBytes?: number,
 *           maxRedirects?: number, accept?: string, signal?: AbortSignal }} [options]
 * @returns {Promise<{ url: string, finalUrl: string, status: number, headers: Record<string, string>,
 *           body: Buffer, truncated: boolean, redirectChain: { url: string, status: number }[],
 *           ttfbMs: number, totalMs: number, encoding: string | null, compressedBytes: number }>}
 */
export async function safeFetch(input, options = {}) {
  const {
    guard = publicInternetGuard,
    userAgent = "SiteWorldBot",
    timeoutMs = 15_000,
    maxBytes = 5 * 1024 * 1024,
    maxRedirects = 5,
    accept = "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
    signal,
  } = options;

  const started = performance.now();
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const redirectChain = [];
  let current = assertUrlAllowed(input, guard);

  for (let hop = 0; ; hop++) {
    const response = await request(current.href, {
      method: "GET",
      dispatcher: agentFor(guard),
      signal: combined,
      headers: {
        "user-agent": userAgent,
        accept,
        "accept-encoding": "gzip, deflate, br",
        "accept-language": "en,*;q=0.5",
      },
    });
    const ttfbMs = performance.now() - started;
    const headers = flattenHeaders(response.headers);

    if (response.statusCode >= 300 && response.statusCode < 400 && headers.location) {
      await response.body.dump().catch(() => {});
      redirectChain.push({ url: current.href, status: response.statusCode });
      if (hop >= maxRedirects)
        throw new FetchError("too_many_redirects", `More than ${maxRedirects} redirects.`, { redirectChain });
      let next;
      try {
        next = new URL(headers.location, current);
      } catch {
        throw new FetchError("bad_redirect", "Redirect target is not a valid URL.", {
          location: headers.location,
        });
      }
      current = assertUrlAllowed(next.href, guard);
      continue;
    }

    const { buffer, truncated, compressedBytes } = await readBody(response.body, maxBytes);
    const encoding = headers["content-encoding"]?.toLowerCase() ?? null;
    let body = buffer;
    if (!truncated && encoding) body = decompress(buffer, encoding, maxBytes);

    return {
      url: String(input),
      finalUrl: current.href,
      status: response.statusCode,
      headers,
      body,
      truncated,
      redirectChain,
      ttfbMs: Math.round(ttfbMs),
      totalMs: Math.round(performance.now() - started),
      encoding,
      compressedBytes,
    };
  }
}

export class FetchError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = "FetchError";
    this.code = code;
    this.details = details;
  }
}

async function readBody(body, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.length;
    if (size > maxBytes) {
      body.destroy();
      return { buffer: Buffer.concat(chunks), truncated: true, compressedBytes: size };
    }
    chunks.push(chunk);
  }
  return { buffer: Buffer.concat(chunks), truncated: false, compressedBytes: size };
}

function decompress(buffer, encoding, maxBytes) {
  const opts = { maxOutputLength: maxBytes * 4 };
  try {
    if (encoding.includes("br")) return zlib.brotliDecompressSync(buffer, opts);
    if (encoding.includes("gzip")) return zlib.gunzipSync(buffer, opts);
    if (encoding.includes("deflate")) return zlib.inflateSync(buffer, opts);
  } catch (error) {
    throw new FetchError("bad_encoding", `Could not decode ${encoding} response.`, { cause: String(error) });
  }
  return buffer;
}

function flattenHeaders(raw) {
  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    const k = key.toLowerCase();
    // Set-Cookie values contain commas (Expires=…), so they're joined by newlines.
    out[k] = Array.isArray(value) ? value.join(k === "set-cookie" ? "\n" : ", ") : String(value);
  }
  return out;
}

export function isUnsafe(error) {
  return (
    error instanceof UnsafeUrlError || error?.cause instanceof UnsafeUrlError || error?.code === "unsafe_url"
  );
}
