/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useMemo } from "react";

import { useLocale } from "./locale-store.js";
import { uiTr } from "./ui-tr.js";

/**
 * Product-UI translation, gettext style: the English text is the key, so
 * components stay readable and anything not yet translated falls back to
 * English instead of breaking. `{name}` placeholders are filled from `vars`.
 */
export function translate(locale, text, vars) {
  let out = locale === "tr" ? (uiTr[text] ?? text) : text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => (vars[k] === undefined ? `{${k}}` : String(vars[k])));
  return out;
}

/** `const t = useT(); t("Not measured")` — plus the active locale. */
export function useT() {
  const locale = useLocale();
  return useMemo(() => Object.assign((text, vars) => translate(locale, text, vars), { locale }), [locale]);
}

/** Plural helper: picks `one` or `other` by count, then translates. */
export function plural(t, n, one, other, vars = {}) {
  return t(n === 1 ? one : other, { n, ...vars });
}
