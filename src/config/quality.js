/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Render quality presets for the 3D world. The scene reads one of these
 * instead of hard-coding pixel ratios or shadow settings, and
 * `lib/device/capabilities.js` picks the default.
 */
export const qualityLevels = /** @type {const} */ (["low", "medium", "high", "ultra"]);
/** @typedef {typeof qualityLevels[number]} QualityLevel */

/**
 * @typedef {object} QualityPreset
 * @property {number} maxPixelRatio Upper bound for renderer pixel ratio.
 * @property {boolean} antialias
 * @property {boolean} shadows
 * @property {number} shadowMapSize
 * @property {number} particleCount Ambient particles drawn over the city.
 * @property {boolean} windows Draw procedural window grids.
 */

/** @type {Record<QualityLevel, QualityPreset>} */
export const qualityPresets = {
  low: {
    maxPixelRatio: 1,
    antialias: false,
    shadows: false,
    shadowMapSize: 0,
    particleCount: 0,
    windows: false,
  },
  medium: {
    maxPixelRatio: 1.5,
    antialias: true,
    shadows: false,
    shadowMapSize: 0,
    particleCount: 150,
    windows: true,
  },
  high: {
    maxPixelRatio: 2,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    particleCount: 400,
    windows: true,
  },
  ultra: {
    maxPixelRatio: 2,
    antialias: true,
    shadows: true,
    shadowMapSize: 2048,
    particleCount: 900,
    windows: true,
  },
};
