/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useT } from "./ui.js";

/**
 * Translated text inside server-rendered product pages:
 * `<T>Demo worlds</T>`, `<T vars={{ n }}>{"{n} pages"}</T>`.
 * Renders English on the server and switches after hydration.
 */
export function T({ children, vars }) {
  const t = useT();
  return t(String(children ?? ""), vars);
}
