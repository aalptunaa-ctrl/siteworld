/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";

import { AppError, isAppError } from "@/lib/errors.js";

import { clientIp } from "./client-ip.js";

/** Standard API envelope (see services/api-client.js). */
export function ok(data, init = {}) {
  return Response.json(
    { ok: true, data },
    { status: init.status ?? 200, headers: { "cache-control": "no-store", ...init.headers } },
  );
}

export function fail(error) {
  if (error instanceof ZodError) {
    const fields = {};
    for (const issue of error.issues) (fields[issue.path.join(".") || "body"] ??= []).push(issue.message);
    return Response.json(
      {
        ok: false,
        error: { code: "validation_failed", message: error.issues[0]?.message ?? "Invalid input.", fields },
      },
      { status: 422 },
    );
  }
  if (isAppError(error)) {
    return Response.json(
      { ok: false, error: { code: error.code, message: error.message, fields: error.fields } },
      { status: error.status ?? 400 },
    );
  }
  console.error("[api] unexpected error", error);
  return Response.json(
    { ok: false, error: { code: "internal_error", message: "Something went wrong on our side." } },
    { status: 500 },
  );
}

/** Wrap a route handler so every error becomes a clean envelope. */
export function handle(fn) {
  return async (request, context) => {
    try {
      return await fn(request, context);
    } catch (error) {
      // Next.js control flow (e.g. connection() ending a prerender) isn't an app error.
      unstable_rethrow(error);
      return fail(error);
    }
  };
}

/**
 * CSRF defense for state-changing requests: JSON bodies only, and the
 * Origin (when sent) must match the host serving the API.
 */
export function assertSameOrigin(request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    throw new AppError("forbidden", "Cross-origin request refused.", { status: 403 });
  }
}

const buckets = new Map();
/** Sliding-window rate limit per client address (in-memory, per server). */
export function rateLimit(request, { key, limit, windowMs }) {
  const ip = clientIp(request);
  const id = `${key}:${ip}`;
  const nowMs = Date.now();
  const hits = (buckets.get(id) ?? []).filter((t) => nowMs - t < windowMs);
  if (hits.length >= limit) return false;
  hits.push(nowMs);
  buckets.set(id, hits);
  // Forget idle clients so the map can't grow without bound.
  if (buckets.size > 10_000)
    for (const [k, v] of buckets) if (!v.length || nowMs - v[v.length - 1] > windowMs) buckets.delete(k);
  return true;
}
