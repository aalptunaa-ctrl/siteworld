/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useEffect } from "react";

import { usePublicConfig } from "@/features/scan/use-public-config";

const BEACON = "https://static.cloudflareinsights.com/beacon.min.js";

/**
 * Cloudflare Web Analytics: cookie-free page-view counts. Loads only when the
 * server has SITEWORLD_CF_ANALYTICS_TOKEN, after the page, and counts
 * client-side navigations too ("spa").
 */
export function CloudflareAnalytics() {
  const token = usePublicConfig().data?.analyticsToken;
  useEffect(() => {
    if (!token || document.querySelector(`script[src="${BEACON}"]`)) return;
    const s = document.createElement("script");
    s.src = BEACON;
    s.defer = true;
    s.dataset.cfBeacon = JSON.stringify({ token, spa: true });
    document.body.appendChild(s);
  }, [token]);
  return null;
}
