/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { seededRange } from "./random.js";

/**
 * Skyscrapers for the metropolis layout. Same encoding as the town:
 *
 * - floors   ← importance (the homepage is the tallest tower downtown)
 * - frontage ← content volume
 * - lit windows ← content density; orphan pages stay dark
 * - pages that return an error are construction sites with a crane
 *
 * Block roles: body (glass, windows), roof (slabs, crowns, tanks), door,
 * neon (district-coloured signs and bands, emissive), mast (spires, cranes).
 * Local frame: front faces +z.
 */

export const TOWER_FLOOR = 0.85;

export const towerTypeByPageType = {
  homepage: "supertall",
  category: "office-tower",
  product: "glass-tower",
  landing: "spire-tower",
  article: "residential",
  documentation: "slab",
  support: "midrise",
  contact: "midrise",
  account: "lowrise",
  utility: "lowrise",
  unknown: "small-tower",
};

export const towerSpecs = {
  supertall: { floors: [72, 72], width: [7.2, 7.2], depth: [7.2, 7.2] },
  "office-tower": { floors: [22, 48], width: [5.2, 6.4], depth: [5.2, 6.2] },
  "glass-tower": { floors: [12, 32], width: [4.4, 5.6], depth: [4.4, 5.4] },
  "spire-tower": { floors: [14, 30], width: [4, 4.8], depth: [4, 4.8] },
  residential: { floors: [8, 20], width: [4, 5], depth: [4, 5] },
  slab: { floors: [16, 34], width: [6, 6.6], depth: [3.2, 3.8] },
  midrise: { floors: [6, 14], width: [4.6, 5.6], depth: [4.4, 5.2] },
  lowrise: { floors: [3, 6], width: [3.8, 4.6], depth: [3.8, 4.6] },
  "small-tower": { floors: [6, 12], width: [3.8, 4.6], depth: [3.8, 4.6] },
  construction: { floors: [3, 3], width: [4.6, 4.6], depth: [4.6, 4.6] },
};

export const towerLabels = {
  supertall: "Supertall tower",
  "office-tower": "Office tower",
  "glass-tower": "Glass tower",
  "spire-tower": "Spire tower",
  residential: "Residential tower",
  slab: "Slab tower",
  midrise: "Mid-rise",
  lowrise: "Low-rise",
  "small-tower": "Tower",
  construction: "Construction site — page returns an error",
};

const lerp = (a, b, t) => a + (b - a) * t;

function block(cx, y0, cz, w, h, d, { windows = false, shape = "box", role = "body" } = {}) {
  return { offset: [cx, y0 + h / 2, cz], size: [w, h, d], windows, shape, role };
}

/**
 * @param {import("@/types/graph.js").PageNode} node
 * @param {number} contentT Normalized content size (0–1).
 */
export function designTower(node, contentT) {
  const broken = node.statusCode !== null && node.statusCode >= 400;
  const type = broken ? "construction" : (towerTypeByPageType[node.pageType] ?? "small-tower");
  const spec = towerSpecs[type];
  const key = node.id;
  const t = Math.pow(node.importance, 0.75);
  const floors = Math.round(lerp(spec.floors[0], spec.floors[1], t));
  const w = lerp(spec.width[0], spec.width[1], contentT);
  const d = lerp(spec.depth[0], spec.depth[1], seededRange(`${key}:td`, 0, 1));
  const H = floors * TOWER_FLOOR;
  const blocks = [];
  let front = d / 2 + 0.1;

  switch (type) {
    case "supertall": {
      const podium = 4 * TOWER_FLOOR;
      blocks.push(block(0, 0, 0, w + 2.4, podium, d + 2.4, { windows: true }));
      const h1 = H * 0.55;
      const h2 = H * 0.27;
      const h3 = H * 0.18;
      blocks.push(block(0, podium, 0, w, h1, d, { windows: true }));
      blocks.push(block(0, podium + h1, 0, w * 0.74, h2, d * 0.74, { windows: true }));
      blocks.push(block(0, podium + h1 + h2, 0, w * 0.48, h3, d * 0.48, { windows: true }));
      blocks.push(block(0, podium + h1 + h2 + h3, 0, w * 0.52, 0.5, d * 0.52, { role: "neon" }));
      blocks.push(block(0, podium + h1 + h2 + h3 + 0.5, 0, 0.3, 12, 0.3, { role: "mast" }));
      front = (d + 2.4) / 2 + 0.1;
      break;
    }
    case "office-tower": {
      const base = H * 0.72;
      blocks.push(block(0, 0, 0, w, base, d, { windows: true }));
      blocks.push(block(0, base, 0, w * 0.78, H - base, d * 0.78, { windows: true }));
      blocks.push(block(0, H, 0, w * 0.8, 0.35, d * 0.8, { role: "roof" }));
      if (floors > 34) blocks.push(block(w * 0.2, H + 0.35, 0, 0.18, 5, 0.18, { role: "mast" }));
      break;
    }
    case "glass-tower": {
      const podium = 2 * TOWER_FLOOR;
      const pw = Math.min(6.8, w + 0.8);
      blocks.push(block(0, 0, 0, pw, podium, Math.min(6.8, d + 0.8), { windows: true }));
      blocks.push(
        block(0, podium - 0.18, 0, pw + 0.06, 0.2, Math.min(6.8, d + 0.8) + 0.06, { role: "neon" }),
      );
      blocks.push(block(0, podium, 0, w, H - podium, d, { windows: true }));
      blocks.push(block(0, H, 0, w + 0.1, 0.25, d + 0.1, { role: "roof" }));
      front = Math.min(6.8, d + 0.8) / 2 + 0.1;
      break;
    }
    case "spire-tower": {
      const h1 = H * 0.6;
      blocks.push(block(0, 0, 0, w, h1, d, { windows: true }));
      blocks.push(block(0, h1, 0, w * 0.75, H * 0.25, d * 0.75, { windows: true }));
      blocks.push(block(0, h1 + H * 0.25, 0, w * 0.5, H * 0.15, d * 0.5, { windows: true }));
      blocks.push(block(0, H, 0, 0.22, 6, 0.22, { role: "mast" }));
      blocks.push(block(w / 2 + 0.06, H * 0.1, d * 0.3, 0.12, H * 0.35, 0.9, { role: "neon" }));
      break;
    }
    case "residential": {
      blocks.push(block(0, 0, 0, w, H, d, { windows: true }));
      blocks.push(block(0, H, 0, w + 0.15, 0.3, d + 0.15, { role: "roof" }));
      // A rooftop water tank.
      blocks.push(block(-w * 0.2, H + 0.3, -d * 0.15, 1.1, 0.9, 1.1, { role: "roof" }));
      blocks.push(block(-w * 0.2, H + 1.2, -d * 0.15, 1.2, 0.5, 1.2, { shape: "gable", role: "roof" }));
      break;
    }
    case "slab": {
      blocks.push(block(0, 0, 0, w, H, d, { windows: true }));
      blocks.push(block(0, H, 0, w * 0.9, 0.6, d * 0.7, { role: "roof" }));
      break;
    }
    case "midrise": {
      blocks.push(block(0, 0, 0, w, H, d, { windows: true }));
      blocks.push(block(0, H, 0, w + 0.1, 0.25, d + 0.1, { role: "roof" }));
      // Vertical neon sign on the front corner, Tokyo style.
      blocks.push(
        block(w / 2 - 0.5, TOWER_FLOOR * 1.2, d / 2 + 0.3, 0.14, Math.max(2, H * 0.6), 0.9, { role: "neon" }),
      );
      front = d / 2 + 0.8;
      break;
    }
    case "construction": {
      blocks.push(block(0, 0, 0, w, H, d));
      blocks.push(block(w * 0.35, 0, -d * 0.3, 0.3, H + 9, 0.3, { role: "mast" }));
      blocks.push(block(w * 0.35 - 2.4, H + 8.6, -d * 0.3, 6.5, 0.25, 0.25, { role: "mast" }));
      break;
    }
    default: {
      blocks.push(block(0, 0, 0, w, H, d, { windows: true }));
      blocks.push(block(0, H, 0, w + 0.1, 0.25, d + 0.1, { role: "roof" }));
    }
  }

  const doorW = type === "supertall" ? 2.4 : 1.2;
  const doorD = blocks[0].size[2];
  blocks.push(block(0, 0, doorD / 2 + 0.04, doorW, Math.min(1.4, H - 0.1), 0.1, { role: "door" }));

  const litRatio = broken || node.isOrphan || node.depth === null ? 0 : lerp(0.35, 0.9, contentT);
  const height = Math.max(...blocks.map((b) => b.offset[1] + b.size[1] / 2));
  return {
    archetype: type,
    width: blocks[0].size[0],
    depth: blocks[0].size[2],
    height,
    blocks,
    litRatio,
    front,
    doorZ: doorD / 2 + 0.1,
  };
}
