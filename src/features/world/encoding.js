/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { districtColor } from "@/features/world/graph/classify.js";
import { palette } from "@/config/theme.js";
import { hasValue } from "@/types/common.js";

import { deductionScore } from "@/server/analysis/scoring.js";

import { scoreBand } from "./filters.js";

/**
 * Visual encoding per visualization mode: page data → building color.
 * Pure and Three.js-free, so the 3D scene, the 2D fallback map and the
 * legend all agree. Missing data always maps to the "unknown" grey — never
 * to a healthy color.
 */

export const modeInfo = {
  city: {
    label: "City",
    description: "Districts by content category. Height shows importance, footprint shows content volume.",
  },
  network: {
    label: "Network",
    description: "Link structure. Brighter buildings receive more internal links; red ones receive none.",
  },
  health: {
    label: "Health",
    description: "Technical health from status codes and rule-based findings.",
  },
  technical: {
    label: "Technical",
    description:
      "Technical score per page from crawler rules: status, redirects, broken links, page weight, markup.",
  },
  seo: {
    label: "SEO",
    description:
      "SEO score per page from crawler rules: titles, descriptions, headings, canonicals, indexability.",
  },
  accessibility: {
    label: "Accessibility",
    description: "Automated accessibility score. Automated checks can't confirm WCAG conformance.",
  },
  performance: {
    label: "Performance",
    description: "Measured performance score. Pages without a measurement stay grey.",
  },
};

export const healthColors = {
  healthy: palette.success,
  warning: palette.warning,
  critical: palette.danger,
  unknown: palette.unknown,
};

export const bandColors = {
  good: palette.success,
  fair: palette.warning,
  poor: palette.danger,
  unknown: palette.unknown,
};

export const healthLabels = {
  healthy: "Healthy",
  warning: "Needs attention",
  critical: "Critical",
  unknown: "No data",
};

export const bandLabels = {
  good: "90–100",
  fair: "70–89",
  poor: "Below 70",
  unknown: "Not measured",
};

const NETWORK_RAMP = [palette.night600, palette.electric500, palette.cyan400, palette.ink50];

/** Hex → [r, g, b] in 0–1 (sRGB). */
export function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function ramp(stops, t) {
  const x = Math.min(0.999, Math.max(0, t)) * (stops.length - 1);
  const i = Math.floor(x);
  return mixRgb(hexToRgb(stops[i]), hexToRgb(stops[i + 1]), x - i);
}

const NIGHT = hexToRgb(palette.night800);
const DARK = hexToRgb(palette.night900);

/**
 * @param {import("@/types/world.js").VisualizationMode} mode
 * @param {import("@/types/graph.js").PageNode} node
 * @param {{ maxInDegree: number, colorKey: string }} context
 * @returns {{ rgb: [number, number, number], hex: string, lit: number }}
 *   lit scales the building's lit-window share for this mode.
 */
export function encodeBuilding(mode, node, { maxInDegree, colorKey }) {
  let rgb;
  let lit = 1;
  switch (mode) {
    case "network": {
      if (node.isOrphan) {
        rgb = mixRgb(DARK, hexToRgb(palette.danger), 0.7);
      } else {
        const t = Math.log1p(node.inDegree) / Math.log1p(Math.max(1, maxInDegree));
        rgb = ramp(NETWORK_RAMP, t);
      }
      lit = 0.15;
      break;
    }
    case "health":
      rgb = mixRgb(NIGHT, hexToRgb(healthColors[node.health]), 0.78);
      lit = 0.35;
      break;
    case "technical":
    case "seo": {
      const band = bandOfScore(mode === "seo" ? seoScoreOf(node) : technicalScoreOf(node));
      rgb = mixRgb(NIGHT, hexToRgb(bandColors[band]), band === "unknown" ? 0.45 : 0.78);
      lit = band === "unknown" ? 0 : 0.3;
      break;
    }
    case "accessibility":
    case "performance": {
      const metric =
        mode === "accessibility" ? node.metrics.accessibilityScore : node.metrics.performanceScore;
      const band = scoreBand(metric);
      rgb = mixRgb(NIGHT, hexToRgb(bandColors[band]), band === "unknown" ? 0.45 : 0.78);
      lit = band === "unknown" ? 0 : 0.3;
      break;
    }
    default: {
      const tint = hexToRgb(districtColor(colorKey));
      rgb = node.isOrphan || node.depth === null ? mixRgb(DARK, tint, 0.12) : mixRgb(NIGHT, tint, 0.42);
    }
  }
  return { rgb, hex: rgbToHex(rgb), lit };
}

export function rgbToHex([r, g, b]) {
  const to = (v) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** Warning beacons: critical pages get red lights, serious findings amber. */
export function beaconFor(node) {
  if (node.health === "critical") return "critical";
  if (node.issues.some((i) => i.severity === "serious")) return "serious";
  return null;
}

/** Summary counts for legends. */
export function modeCounts(mode, nodes) {
  const counts = {};
  for (const node of nodes) {
    let key;
    if (mode === "health") key = node.health;
    else if (mode === "seo") key = bandOfScore(seoScoreOf(node));
    else if (mode === "technical") key = bandOfScore(technicalScoreOf(node));
    else if (mode === "accessibility") key = scoreBand(node.metrics.accessibilityScore);
    else if (mode === "performance") key = scoreBand(node.metrics.performanceScore);
    else if (mode === "network") key = node.isOrphan ? "orphan" : "linked";
    else key = node.districtId;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export function formatScore(metric) {
  return hasValue(metric) ? String(Math.round(metric.value)) : null;
}

export function bandOfScore(score) {
  if (score === null || score === undefined) return "unknown";
  return score >= 90 ? "good" : score >= 70 ? "fair" : "poor";
}

const SEO_DEMO_CATEGORIES = new Set(["seo", "metadata"]);
/**
 * SEO score of a page: the stored score for scans; for demo pages the same
 * deduction formula applied to their (demo) SEO findings.
 */
export function seoScoreOf(node) {
  if (node.analysis?.scores && "seo" in node.analysis.scores) return node.analysis.scores.seo ?? null;
  if (node.source === "demo" && node.statusCode !== null && node.statusCode < 400) {
    return deductionScore(node.issues.filter((i) => SEO_DEMO_CATEGORIES.has(i.category)));
  }
  return null;
}

const TECHNICAL_DEMO_CATEGORIES = new Set(["technical", "http", "links", "structure"]);
/** Technical score: stored for scans; demo pages apply the same formula to their demo findings. */
export function technicalScoreOf(node) {
  if (node.analysis?.scores && "technical" in node.analysis.scores)
    return node.analysis.scores.technical ?? null;
  if (node.source === "demo") {
    return deductionScore(node.issues.filter((i) => TECHNICAL_DEMO_CATEGORIES.has(i.category)));
  }
  return null;
}

export const SCORE_CATEGORIES = ["seo", "accessibility", "performance", "technical"];

/** A page's 0–100 score in one category, or null when it wasn't measured. */
export function pageScore(node, category) {
  if (category === "seo") return seoScoreOf(node);
  if (category === "technical") return technicalScoreOf(node);
  const metric =
    category === "accessibility" ? node.metrics.accessibilityScore : node.metrics.performanceScore;
  return hasValue(metric) ? metric.value : null;
}
