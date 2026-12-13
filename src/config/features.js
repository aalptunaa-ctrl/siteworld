/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Feature availability. Each phase flips its flag once the feature actually
 * works, and navigation only links to enabled features — so the app never
 * ships a button that leads nowhere.
 */
export const features = Object.freeze({
  /** Landing page sections (#how-it-works, #reveals, …). */
  landingSections: true,
  /** Demo worlds at /explore and /world/[id]. */
  demoWorld: true,
  /** Real scanning: crawler, scan API and live progress. */
  scanning: true,
  /** Accounts and dashboard — backend phase. */
  accounts: false,
});

/** @typedef {keyof typeof features} FeatureKey */

/** @param {FeatureKey} key */
export function isFeatureEnabled(key) {
  return features[key];
}
