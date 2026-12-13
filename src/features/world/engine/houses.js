/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { seededRange } from "./random.js";

/**
 * Houses for the street layout. Like the towers in `buildings.js`, each page
 * type maps to a parameter set, and size encodes data:
 *
 * - floors   ← importance
 * - frontage ← content volume (word count, log-scaled across the site)
 * - lit windows ← content density; orphan pages stay dark
 * - pages that return an error are ruins: a low shell with no roof
 *
 * Local frame: the front (door) faces +z; y is up from the ground.
 */

export const FLOOR = 1.15;

export const houseTypeByPageType = {
  homepage: "town-hall",
  category: "corner-hall",
  product: "shop",
  landing: "pavilion",
  article: "townhouse",
  documentation: "library",
  support: "service",
  contact: "service",
  account: "kiosk",
  utility: "kiosk",
  unknown: "cottage",
};

export const houseSpecs = {
  "town-hall": { floors: [4, 4], width: [6.2, 6.2], depth: [5.6, 5.6], roof: "flat" },
  "corner-hall": { floors: [3, 5], width: [3.8, 4.8], depth: [3.4, 4], roof: "flat" },
  shop: { floors: [1, 3], width: [2.6, 3.6], depth: [2.8, 3.3], roof: "flat", awning: true },
  pavilion: { floors: [1, 2], width: [3.2, 4.2], depth: [3, 3.4], roof: "gable" },
  townhouse: { floors: [2, 3], width: [2.3, 3.3], depth: [2.8, 3.3], roof: "gable" },
  library: { floors: [2, 4], width: [3.1, 4.1], depth: [3.2, 3.7], roof: "flat", cornice: true },
  service: { floors: [1, 2], width: [2.9, 3.7], depth: [2.8, 3.3], roof: "flat", awning: true },
  kiosk: { floors: [1, 1], width: [1.9, 2.3], depth: [1.9, 2.3], roof: "flat" },
  cottage: { floors: [1, 2], width: [2.1, 2.7], depth: [2.3, 2.8], roof: "gable" },
  ruin: { floors: [0.45, 0.45], width: [2.2, 2.2], depth: [2.2, 2.2], roof: "none" },
};

export const houseLabels = {
  "town-hall": "Town hall",
  "corner-hall": "Section hall",
  shop: "Shop",
  pavilion: "Pavilion",
  townhouse: "Townhouse",
  library: "Library",
  service: "Service center",
  kiosk: "Kiosk",
  cottage: "Cottage",
  ruin: "Ruin — page returns an error",
};

const lerp = (a, b, t) => a + (b - a) * t;

function block(cx, y0, cz, w, h, d, { windows = false, shape = "box", role = "body" } = {}) {
  return { offset: [cx, y0 + h / 2, cz], size: [w, h, d], windows, shape, role };
}

/**
 * @param {import("@/types/graph.js").PageNode} node
 * @param {number} contentT Normalized content size (0–1).
 */
export function designHouse(node, contentT) {
  const broken = node.statusCode !== null && node.statusCode >= 400;
  const type = broken ? "ruin" : (houseTypeByPageType[node.pageType] ?? "cottage");
  const spec = houseSpecs[type];
  const key = node.id;
  const importanceT = Math.pow(node.importance, 0.8);

  const floors =
    spec.floors[0] === spec.floors[1]
      ? spec.floors[0]
      : Math.round(lerp(spec.floors[0], spec.floors[1], importanceT));
  const width = lerp(spec.width[0], spec.width[1], contentT);
  const depth = lerp(spec.depth[0], spec.depth[1], seededRange(`${key}:hd`, 0, 1));
  const bodyH = floors * FLOOR;
  const blocks = [block(0, 0, 0, width, bodyH, depth, { windows: !broken })];
  let front = depth / 2 + 0.1;

  if (spec.roof === "gable") {
    const roofH = Math.min(1.4, width * 0.38);
    blocks.push(block(0, bodyH, 0, width + 0.3, roofH, depth + 0.3, { shape: "gable", role: "roof" }));
  } else if (spec.roof === "flat") {
    blocks.push(block(0, bodyH, 0, width + 0.16, 0.2, depth + 0.16, { role: "roof" }));
  }
  if (spec.cornice) blocks.push(block(0, FLOOR - 0.12, 0, width + 0.3, 0.14, depth + 0.3, { role: "roof" }));
  if (type === "town-hall") {
    const towerH = 3.5 * FLOOR;
    blocks.push(block(0, bodyH + 0.2, -depth * 0.12, 1.7, towerH, 1.7, { windows: true }));
    blocks.push(block(0, bodyH + 0.2 + towerH, -depth * 0.12, 1.9, 0.18, 1.9, { role: "roof" }));
    blocks.push(block(0, bodyH + 0.38 + towerH, -depth * 0.12, 0.12, 1.6, 0.12, { role: "roof" }));
    // Front steps.
    blocks.push(block(0, 0, depth / 2 + 0.35, 2.6, 0.16, 0.7, { role: "roof" }));
    front = depth / 2 + 0.7;
  }
  if (spec.awning) {
    const aw = type === "service" ? width * 0.95 : width * 0.8;
    blocks.push(
      block(0, Math.min(bodyH, FLOOR) - 0.05, depth / 2 + 0.36, aw, 0.08, 0.72, { role: "awning" }),
    );
    front = depth / 2 + 0.75;
  }

  const doorW = type === "town-hall" ? 1.5 : type === "shop" || type === "service" ? 1 : 0.75;
  const doorH = broken ? 0.42 : Math.min(bodyH - 0.1, type === "town-hall" ? 1.6 : 0.95);
  blocks.push(block(0, 0, depth / 2 + 0.04, doorW, doorH, 0.1, { role: "door" }));

  const litRatio = broken || node.isOrphan || node.depth === null ? 0 : lerp(0.25, 0.85, contentT);
  const height = Math.max(...blocks.map((b) => b.offset[1] + b.size[1] / 2));
  return { archetype: type, width, depth, height, blocks, litRatio, front, doorZ: depth / 2 + 0.1 };
}
