/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True after hydration; false on the server and during the hydrating render. */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * Render children only in the browser. Use around anything that touches
 * `window`, WebGL or Three.js so it never runs during server rendering.
 * Prefer `next/dynamic(..., { ssr: false })` for heavy modules.
 */
export function ClientOnly({ children, fallback = null }) {
  return useHydrated() ? children : fallback;
}
