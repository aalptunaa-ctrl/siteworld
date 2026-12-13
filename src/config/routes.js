/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Central route map. Build hrefs through these helpers instead of string
 * literals so a route rename is a one-line change.
 */
export const routes = Object.freeze({
  home: "/",
  explore: "/explore",
  scan: "/scan",
  terms: "/terms",
  privacy: "/privacy",
  bot: "/bot",
  story: "/story",
  /** @param {string} scanId */
  scanProgress: (scanId) => `/scan/${encodeURIComponent(scanId)}`,
  /** @param {string} worldId */
  world: (worldId) => `/world/${encodeURIComponent(worldId)}`,
  dashboard: "/dashboard",
  settings: "/settings",
});
