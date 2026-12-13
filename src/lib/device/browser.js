/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * @typedef {"chrome" | "edge" | "firefox" | "safari-mac" | "safari-ios" | "chrome-android" | "samsung" | "other"} BrowserKind
 */

/**
 * Which browser's settings to explain, from the user agent. Pure (tested).
 * Order matters: Edge, Samsung Internet and every iOS browser also say "Chrome" or "Safari".
 * iPadOS reports itself as a Mac; `touch` tells the two apart.
 *
 * @param {string} ua navigator.userAgent
 * @param {{ touch?: boolean }} [options]
 * @returns {BrowserKind}
 */
export function detectBrowser(ua, { touch = false } = {}) {
  if (!ua) return "other";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch);
  if (ios) return "safari-ios"; // every iOS browser runs on Safari's engine and settings
  if (/SamsungBrowser/.test(ua)) return "samsung";
  if (/Edg(e|A|iOS)?\//.test(ua)) return "edge";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Android/.test(ua) && /Chrome\//.test(ua)) return "chrome-android";
  if (/Chrome\/|Chromium\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua) && /Macintosh/.test(ua)) return "safari-mac";
  return "other";
}
