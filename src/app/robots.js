/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { publicEnv } from "@/lib/env";

/**
 * Public pages are open to search engines. The API and visitors' own scan
 * results stay out: scans are unlisted and private to whoever started them.
 */
export default function robots() {
  const base = publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/scan/", "/world/scn_"] },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
