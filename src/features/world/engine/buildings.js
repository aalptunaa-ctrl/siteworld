/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { seededRange } from "./random.js";

/**
 * Procedural building design. Each page type maps to an archetype — a set of
 * parameters, not a model — and size encodes data:
 *
 * - height    ← importance (PageRank-led score)
 * - footprint ← content volume (word count, log-scaled across the site)
 * - lit windows ← content density; orphan pages stay dark
 */

/** @type {Record<import("@/types/website.js").PageType, import("@/types/world.js").BuildingArchetype>} */
export const archetypeByPageType = {
  homepage: "landmark",
  category: "hub",
  product: "commercial",
  landing: "commercial",
  article: "library",
  documentation: "knowledge-tower",
  support: "service-center",
  contact: "service-center",
  account: "utility",
  utility: "utility",
  unknown: "residential",
};

/** Height and footprint ranges per archetype, in world units. */
export const archetypeSpecs = {
  landmark: { height: [11, 17], width: [3.6, 4.4] },
  hub: { height: [4.5, 9.5], width: [2.6, 3.3] },
  commercial: { height: [2.6, 7], width: [2, 2.9] },
  library: { height: [1.5, 3.4], width: [2.3, 3.2] },
  "knowledge-tower": { height: [3, 8], width: [1.4, 2] },
  "service-center": { height: [2, 4.6], width: [2.1, 2.8] },
  residential: { height: [1.2, 3], width: [1.3, 1.8] },
  utility: { height: [0.9, 2], width: [1.1, 1.5] },
};

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Normalize content sizes to 0–1 on a log scale across the site, so one huge
 * page doesn't flatten everything else. Unmeasured pages get the median.
 *
 * @param {(number | null)[]} sizes
 * @returns {(value: number | null) => number}
 */
export function createContentScale(sizes) {
  const logs = sizes.filter((s) => s !== null && s > 0).map((s) => Math.log10(s));
  if (logs.length === 0) return () => 0.5;
  const min = Math.min(...logs);
  const max = Math.max(...logs);
  const sorted = [...logs].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const range = max - min || 1;
  return (value) => {
    const log = value !== null && value > 0 ? Math.log10(value) : median;
    return Math.min(1, Math.max(0, (log - min) / range));
  };
}

/**
 * @param {import("@/types/graph.js").PageNode} node
 * @param {number} contentT Normalized content size (0–1).
 * @returns {{ archetype: import("@/types/world.js").BuildingArchetype, width: number, depth: number, height: number, blocks: import("@/types/world.js").BuildingBlock[], litRatio: number }}
 */
export function designBuilding(node, contentT) {
  const archetype = archetypeByPageType[node.pageType] ?? "residential";
  const spec = archetypeSpecs[archetype];
  const importanceT = Math.pow(node.importance, 0.7);

  const height = lerp(spec.height[0], spec.height[1], importanceT) * seededRange(`${node.id}:h`, 0.92, 1.08);
  const width = lerp(spec.width[0], spec.width[1], contentT);
  const depth = width * seededRange(`${node.id}:d`, 0.82, 1.08);
  const blocks = blocksFor(archetype, width, depth, height, node.id);
  const litRatio = node.isOrphan || node.depth === null ? 0 : lerp(0.18, 0.8, contentT);

  return { archetype, width, depth, height: blocksTop(blocks), blocks, litRatio };
}

function block(cx, y0, cz, w, h, d, windows = true) {
  return { offset: [cx, y0 + h / 2, cz], size: [w, h, d], windows };
}

function blocksTop(blocks) {
  return Math.max(...blocks.map((b) => b.offset[1] + b.size[1] / 2));
}

/** Stack simple boxes into an archetype silhouette. */
function blocksFor(archetype, w, d, h, key) {
  switch (archetype) {
    case "landmark": {
      const b1 = h * 0.42;
      const b2 = h * 0.33;
      const b3 = h * 0.25;
      return [
        block(0, 0, 0, w, b1, d),
        block(0, b1, 0, w * 0.74, b2, d * 0.74),
        block(0, b1 + b2, 0, w * 0.48, b3, d * 0.48),
        block(0, b1 + b2 + b3, 0, w * 0.07, h * 0.22, d * 0.07, false),
      ];
    }
    case "hub": {
      const base = h * 0.68;
      return [block(0, 0, 0, w, base, d), block(0, base, 0, w * 0.68, h - base, d * 0.68)];
    }
    case "commercial": {
      const offset = seededRange(`${key}:roof`, -0.18, 0.18) * w;
      return [
        block(0, 0, 0, w, h, d),
        block(offset, h, 0, w * 0.36, Math.min(0.6, h * 0.12), d * 0.4, false),
      ];
    }
    case "library":
      return [block(0, 0, 0, w, h, d), block(0, h, 0, w * 1.06, 0.14, d * 1.06, false)];
    case "knowledge-tower": {
      const cap = Math.max(0.35, h * 0.1);
      return [block(0, 0, 0, w, h, d), block(0, h, 0, w * 0.6, cap, d * 0.6, false)];
    }
    case "service-center": {
      const base = h * 0.55;
      return [block(0, 0, 0, w, base, d), block(0, base, 0, w * 0.86, h - base, d * 0.86)];
    }
    default:
      return [block(0, 0, 0, w, h, d)];
  }
}
