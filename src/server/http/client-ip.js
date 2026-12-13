/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { serverEnv } from "../env.js";

/**
 * The visitor's address, from the header the deployment's proxy sets.
 * Behind Cloudflare only CF-Connecting-IP can be trusted: X-Forwarded-For
 * keeps whatever the client sent in front of the real address.
 */
export function clientIp(request, mode = serverEnv().SITEWORLD_TRUST_PROXY) {
  const h = request.headers;
  if (mode === "cloudflare") {
    const cf = h.get("cf-connecting-ip")?.trim();
    if (cf) return cf;
  }
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "local";
}
