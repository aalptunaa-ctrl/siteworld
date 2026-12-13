/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { create } from "zustand";

/**
 * App-wide UI state that isn't tied to a single world. World state
 * (selection, hover, filters, camera) lives in `world-store.js` so 3D updates
 * never re-render the site chrome.
 */
export const useUiStore = create((set) => ({
  mobileNavOpen: false,
  /** User's explicit choice; null means "use the device recommendation". */
  qualityOverride: /** @type {import("@/config/quality.js").QualityLevel | null} */ (null),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  toggleMobileNav: () => set((state) => ({ mobileNavOpen: !state.mobileNavOpen })),
  setQualityOverride: (quality) => set({ qualityOverride: quality }),
  /** City layout: "street" (walkable town), "metropolis" (skyscraper grid) or "organic" (district clusters). */
  layoutPreference: /** @type {"street" | "metropolis" | "organic"} */ ("metropolis"),
  setLayoutPreference: (layout) => set({ layoutPreference: layout }),
  /** Lighting of the 3D city. */
  timeOfDay: /** @type {"night" | "day"} */ ("night"),
  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  /** City layers the viewer can toggle. Traffic only works with a connected analytics source. */
  layers: {
    roads: true,
    labels: true,
    hubs: true,
    billboards: true,
    opportunities: true,
    pulses: false,
    traffic: false,
    underground: false,
  },
  toggleLayer: (key) => set((s) => ({ layers: { ...s.layers, [key]: !s.layers[key] } })),
}));
