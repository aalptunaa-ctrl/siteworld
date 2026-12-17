/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { serverEnv } from "../env.js";

/**
 * What a request says about the visitor, for the operator's stats page:
 * browser, language, the page the scan was started from and — behind
 * Cloudflare only, where the headers can be trusted — approximate location.
 * Never the address itself.
 *
 * Country comes with every Cloudflare request; region, city and time zone
 * need the "Add visitor location headers" managed transform.
 */

const clip = (value, max) => {
  const v = value?.trim();
  return v ? v.slice(0, max) : null;
};

/** Cloudflare sends non-ASCII city names as raw UTF-8 bytes (read as Latin-1). */
function text(value) {
  const v = clip(value, 120);
  if (!v) return null;
  try {
    if (/%[0-9a-f]{2}/i.test(v)) return decodeURIComponent(v);
    return /[\u0080-ÿ]/.test(v) ? Buffer.from(v, "latin1").toString("utf8") : v;
  } catch {
    return v;
  }
}

export function requestInfo(request, mode = serverEnv().SITEWORLD_TRUST_PROXY) {
  const h = request.headers;
  const cloudflare = mode === "cloudflare";
  const country = cloudflare ? clip(h.get("cf-ipcountry"), 2)?.toUpperCase() : null;
  let referrer = null;
  try {
    const ref = h.get("referer");
    if (ref) {
      const u = new URL(ref);
      referrer = clip(`${u.host}${u.pathname}`, 300);
    }
  } catch {}
  return {
    userAgent: clip(h.get("user-agent"), 512),
    // XX = unknown, T1 = Tor
    country: country && /^[A-Z][A-Z0-9]$/.test(country) && country !== "XX" ? country : null,
    region: cloudflare ? text(h.get("cf-region")) : null,
    city: cloudflare ? text(h.get("cf-ipcity")) : null,
    timezone: cloudflare ? clip(h.get("cf-timezone"), 64) : null,
    language: clip(h.get("accept-language")?.split(",")[0], 35),
    referrer,
  };
}
