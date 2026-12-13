/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Token values for code that cannot read CSS variables — chiefly Three.js
 * materials and lights, which need concrete colors at construction time.
 *
 * These MUST match `src/styles/tokens.css`; `theme.test.js` fails if they drift.
 */
export const palette = Object.freeze({
  night950: "#050a18",
  night900: "#08112a",
  night850: "#0c1733",
  night800: "#111e3f",
  night700: "#1a2a52",
  night600: "#263a6b",
  ink50: "#eef2ff",
  ink200: "#c3cdec",
  ink400: "#8a98c2",
  ink500: "#67769f",
  electric400: "#5b8fff",
  electric500: "#3d73ff",
  cyan400: "#2fd8e8",
  violet400: "#9a82ff",
  success: "#35d695",
  warning: "#ffa043",
  danger: "#ff5470",
  unknown: "#67769f",
});

/** Maps each palette key to the CSS custom property that mirrors it. */
export const paletteCssVars = Object.freeze({
  night950: "--sw-night-950",
  night900: "--sw-night-900",
  night850: "--sw-night-850",
  night800: "--sw-night-800",
  night700: "--sw-night-700",
  night600: "--sw-night-600",
  ink50: "--sw-ink-50",
  ink200: "--sw-ink-200",
  ink400: "--sw-ink-400",
  ink500: "--sw-ink-500",
  electric400: "--sw-electric-400",
  electric500: "--sw-electric-500",
  cyan400: "--sw-cyan-400",
  violet400: "--sw-violet-400",
  success: "--sw-success",
  warning: "--sw-warning",
  danger: "--sw-danger",
  unknown: "--sw-unknown",
});

/**
 * District colors for the 3D world. Hue-separated and muted enough to sit on
 * the night ground without competing with health colors (green/orange/red).
 */
export const districtColors = Object.freeze({
  main: "#5b8fff",
  products: "#2fd8e8",
  content: "#9a82ff",
  docs: "#4fb3ff",
  support: "#5fe0c0",
  utility: "#8a98c2",
  other: "#67769f",
  // Districts derived from URL sections on scanned sites.
  section0: "#7aa2ff",
  section1: "#45c8d8",
  section2: "#b39bff",
  section3: "#6fd3a8",
  section4: "#e0a96d",
  section5: "#d985c4",
});
