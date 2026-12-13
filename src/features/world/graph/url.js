/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * URL normalization policy shared by the graph builder and (later) the
 * crawler. Two URLs that normalize to the same string are the same page.
 *
 * Policy:
 * - Protocol and hostname are lowercased; default ports are dropped.
 * - The fragment is removed (it never selects a different document).
 * - A trailing slash is removed, except on the root path.
 * - Known tracking parameters are removed; every other parameter is kept and
 *   sorted, because it may select different content (?page=2, ?lang=de).
 * - Percent-encoding is normalized via the WHATWG URL parser.
 */

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "gclid",
  "dclid",
  "fbclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "_ga",
  "_gl",
  "ref_src",
]);

/**
 * @param {string} input Absolute URL, or a relative URL when `base` is given.
 * @param {string} [base]
 * @returns {string | null} Normalized absolute URL, or null when it isn't an http(s) URL.
 */
export function normalizeUrl(input, base) {
  let url;
  try {
    url = base ? new URL(input, base) : new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  url.hash = "";
  url.username = "";
  url.password = "";
  url.hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if ((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443")) {
    url.port = "";
  }

  const kept = [...url.searchParams.entries()]
    .filter(([key]) => !TRACKING_PARAMS.has(key.toLowerCase()))
    .sort(([a, av], [b, bv]) => (a === b ? av.localeCompare(bv) : a.localeCompare(b)));
  url.search = "";
  for (const [key, value] of kept) url.searchParams.append(key, value);

  let path = url.pathname.replace(/\/{2,}/g, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.replace(/\/+$/, "");
  url.pathname = path || "/";

  return url.toString();
}

/** Hostname with a leading "www." removed — www and apex count as the same site. */
export function siteHost(hostname) {
  return hostname.toLowerCase().replace(/^www\./, "");
}

/**
 * True when `url` belongs to the same site as `rootUrl` (same host, ignoring
 * a www. prefix). Subdomains are treated as external.
 */
export function isInternalUrl(url, rootUrl) {
  try {
    return siteHost(new URL(url).hostname) === siteHost(new URL(rootUrl).hostname);
  } catch {
    return false;
  }
}

/** Path segments of a URL, without empty parts: "/a/b/" → ["a", "b"]. */
export function pathSegments(url) {
  try {
    return new URL(url).pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return [];
  }
}
