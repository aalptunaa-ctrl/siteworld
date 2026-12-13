/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { usePathname } from "next/navigation";

import { homeAnchor, homePath, localeFromPathname } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { useLocale } from "@/i18n/locale-store";

/** Landing pages are `/` and `/tr`; their URL decides the language. */
export function isLandingPath(pathname) {
  return pathname === "/" || pathname === "/tr";
}

/** Locale of the current page and the translated site chrome. */
export function useChrome() {
  const pathname = usePathname();
  const stored = useLocale();
  const landing = isLandingPath(pathname);
  const locale = landing ? localeFromPathname(pathname) : stored;
  const t = getDictionary(locale).chrome;
  /** @param {import("@/config/site").NavItem} item */
  const link = (item) => ({
    key: item.key,
    label: t.nav[item.key],
    href: item.anchor ? homeAnchor(locale, item.anchor) : item.href,
  });
  return { locale, t, link, pathname, landing, home: homePath(locale) };
}
