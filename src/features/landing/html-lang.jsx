/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useEffect } from "react";

import { setLocale } from "@/i18n/locale-store";

/**
 * Landing pages set the language from their URL: the document language for
 * assistive technology, and the remembered product-screen language, so
 * someone reading `/tr` gets Turkish scan and city screens too.
 */
export function HtmlLang({ lang }) {
  useEffect(() => {
    setLocale(lang);
  }, [lang]);
  return null;
}
