/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useSyncExternalStore } from "react";

import { LOCALE_STORAGE_KEY } from "@/lib/theme/theme-script";

/**
 * The language of product screens (scan, world). It lives on
 * `<html data-locale>` — set before paint by the bootstrap script, updated by
 * the language switches — and in localStorage. Landing pages set it from
 * their URL, so a visitor who reads `/tr` gets Turkish product screens.
 */

function subscribe(callback) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-locale"] });
  return () => observer.disconnect();
}
const getSnapshot = () => (document.documentElement.getAttribute("data-locale") === "tr" ? "tr" : "en");
const getServerSnapshot = () => "en";

/** Current product locale ("en" | "tr"). */
export function useLocale() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function setLocale(locale) {
  const d = document.documentElement;
  d.setAttribute("data-locale", locale);
  d.lang = locale;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
}
