/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Languages of the marketing pages. English is the default at `/`; Turkish
 * lives under `/tr`. Both are statically rendered — no cookie, no redirect —
 * and linked with hreflang alternates.
 */
export const locales = /** @type {const} */ (["en", "tr"]);
export const defaultLocale = "en";

export const localeNames = { en: "English", tr: "Türkçe" };

/** Locale of a pathname: `/tr` and `/tr/...` are Turkish, everything else English. */
export function localeFromPathname(pathname) {
  return pathname === "/tr" || pathname?.startsWith("/tr/") || pathname?.startsWith("/tr#") ? "tr" : "en";
}

/** Home page of a locale. */
export function homePath(locale) {
  return locale === "tr" ? "/tr" : "/";
}

/** Anchor on the localized home page. */
export function homeAnchor(locale, id) {
  return `${homePath(locale)}#${id}`;
}
