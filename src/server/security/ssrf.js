/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import dns from "node:dns";
import { isIP } from "node:net";

import { isPublicAddress } from "./ip.js";

/**
 * Outbound network policy for everything SiteWorld fetches on a user's
 * behalf. A URL string check is never enough: the real check runs on the
 * addresses DNS returns, at connection time (see safe-fetch.js), and again
 * for every redirect hop.
 */

export const ALLOWED_PORTS = new Set(["", "80", "443"]);

export class UnsafeUrlError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "UnsafeUrlError";
    this.code = "unsafe_url";
    this.details = details;
  }
}

/**
 * @typedef {object} NetworkGuard
 * @property {(address: string) => boolean} isAllowedAddress
 * @property {Set<string>} allowedPorts
 */

/** Production guard: public internet only, standard web ports only. */
export const publicInternetGuard = Object.freeze({
  isAllowedAddress: isPublicAddress,
  allowedPorts: ALLOWED_PORTS,
});

/** Validate the URL itself: scheme, credentials, port, literal IPs. */
export function assertUrlAllowed(input, guard = publicInternetGuard) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new UnsafeUrlError("Not a valid URL.", { url: String(input) });
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UnsafeUrlError("Only http and https URLs can be fetched.", { url: url.href });
  }
  if (url.username || url.password)
    throw new UnsafeUrlError("URLs with credentials are refused.", { url: url.href });
  if (!guard.allowedPorts.has(url.port))
    throw new UnsafeUrlError(`Port ${url.port} is not allowed.`, { url: url.href });
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !guard.isAllowedAddress(host)) {
    throw new UnsafeUrlError("The address points to a private or reserved network.", {
      url: url.href,
      address: host,
    });
  }
  return url;
}

/**
 * DNS lookup that refuses non-public answers. Used as the socket `lookup`
 * so the address that is checked is the address that gets connected —
 * no window for DNS rebinding between check and connect.
 */
export function createGuardedLookup(guard = publicInternetGuard) {
  return function guardedLookup(hostname, options, callback) {
    const opts = typeof options === "function" ? {} : (options ?? {});
    const cb = typeof options === "function" ? options : callback;
    dns.lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
      if (error) return cb(error);
      const blocked = addresses.find((a) => !guard.isAllowedAddress(a.address));
      if (blocked || addresses.length === 0) {
        return cb(
          new UnsafeUrlError(`${hostname} resolves to a private or reserved address.`, {
            host: hostname,
            address: blocked?.address ?? null,
          }),
        );
      }
      if (opts.all) return cb(null, addresses);
      return cb(null, addresses[0].address, addresses[0].family);
    });
  };
}

/** Resolve a hostname ahead of time (used for browser sub-requests). */
export async function assertHostResolvesPublic(hostname, guard = publicInternetGuard) {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (!guard.isAllowedAddress(host)) throw new UnsafeUrlError("Private address.", { host });
    return;
  }
  const addresses = await dns.promises.lookup(host, { all: true, verbatim: true });
  const blocked = addresses.find((a) => !guard.isAllowedAddress(a.address));
  if (blocked || addresses.length === 0) {
    throw new UnsafeUrlError(`${host} resolves to a private or reserved address.`, {
      host,
      address: blocked?.address,
    });
  }
}
