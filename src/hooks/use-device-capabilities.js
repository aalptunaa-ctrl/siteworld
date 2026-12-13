/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useSyncExternalStore } from "react";

import { detectCapabilities } from "@/lib/device/capabilities.js";

// Capabilities don't change during a session; probe WebGL once and cache it.
let cached = null;

function getSnapshot() {
  cached ??= detectCapabilities();
  return cached;
}

const subscribe = () => () => {};
const getServerSnapshot = () => null;

/**
 * Device capabilities for choosing a render quality or the 2D fallback.
 * Returns null on the server and during hydration — render a neutral
 * placeholder until it resolves, never a guess.
 *
 * @returns {import("@/lib/device/capabilities.js").DeviceCapabilities | null}
 */
export function useDeviceCapabilities() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
