/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createRng, hashString } from "./random.js";
import { SpatialHash } from "./spatial-hash.js";

/**
 * Organic city layout.
 *
 * 1. Inside each district, pages are placed by descending importance: the
 *    first (the district hub) at the district center, every later page on a
 *    golden-angle spiral around its BFS parent when the parent lives in the
 *    same district — so a category's pages cluster around it — else around
 *    the district center. A spatial hash rejects overlapping spots.
 * 2. The root's district sits at the world origin with the root at (0, 0).
 *    Other districts ring around it, ordered for stability, then a
 *    deterministic relaxation pushes overlapping districts apart.
 *
 * No Math.random: everything derives from the seed and node ids.
 */

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const STREET_GAP = 0.9;
const DISTRICT_PADDING = 2.4;
const DISTRICT_GAP = 4;

/**
 * @param {{ id: string, parentId: string | null, importance: number, radius: number }[]} items
 *   Pages of one district; radius = half footprint diagonal.
 * @param {number} seed
 * @returns {{ positions: Map<string, [number, number]>, radius: number }}
 */
export function layoutDistrict(items, seed) {
  const ordered = [...items].sort((a, b) => b.importance - a.importance || a.id.localeCompare(b.id));
  const positions = new Map();
  const maxR = Math.max(1, ...ordered.map((i) => i.radius));
  const hash = new SpatialHash(maxR * 2 + STREET_GAP);
  const rng = createRng(seed);
  const spin = rng() * Math.PI * 2;

  ordered.forEach((item, index) => {
    const r = item.radius + STREET_GAP / 2;
    if (index === 0) {
      positions.set(item.id, [0, 0]);
      hash.insert(0, 0, r);
      return;
    }
    const anchor = (item.parentId && positions.get(item.parentId)) ?? [0, 0];
    const step = r * 1.15;
    const jitter = rng() * Math.PI * 2;
    for (let k = 1; k < 4000; k++) {
      const dist = step * Math.sqrt(k) + r;
      const angle = spin + jitter + k * GOLDEN_ANGLE;
      const x = anchor[0] + Math.cos(angle) * dist;
      const z = anchor[1] + Math.sin(angle) * dist;
      if (!hash.collides(x, z, r)) {
        positions.set(item.id, [x, z]);
        hash.insert(x, z, r);
        return;
      }
    }
    throw new Error(`Layout failed to place ${item.id}`);
  });

  // The hub stays at the local origin; the disc radius covers every footprint.
  const radiusById = new Map(items.map((i) => [i.id, i.radius]));
  let radius = 0;
  for (const [id, [x, z]] of positions) {
    radius = Math.max(radius, Math.hypot(x, z) + radiusById.get(id));
  }
  return { positions, radius: radius + DISTRICT_PADDING };
}

/**
 * Place district discs around the central one.
 * @param {{ id: string, radius: number, weight: number }[]} districts Central district first.
 * @param {number} seed
 * @returns {Map<string, [number, number]>}
 */
export function layoutDistricts(districts, seed) {
  const centers = new Map();
  if (districts.length === 0) return centers;
  const [center, ...ring] = districts;
  centers.set(center.id, [0, 0]);
  if (ring.length === 0) return centers;

  const rng = createRng(seed ^ 0x9e3779b9);
  const startAngle = rng() * Math.PI * 2;
  const totalArc = ring.reduce((sum, d) => sum + d.radius, 0);
  let cursor = 0;
  const circles = [{ id: center.id, x: 0, z: 0, r: center.radius, fixed: true }];
  for (const d of ring) {
    const angle = startAngle + ((cursor + d.radius / 2) / totalArc) * Math.PI * 2;
    cursor += d.radius;
    const dist = center.radius + DISTRICT_GAP + d.radius;
    circles.push({
      id: d.id,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      r: d.radius,
      fixed: false,
    });
  }

  // Relaxation: push overlapping discs apart, pull gently toward the center.
  for (let iter = 0; iter < 200; iter++) {
    let moved = false;
    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        const a = circles[i];
        const b = circles[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const min = a.r + b.r + DISTRICT_GAP;
        if (dist < min) {
          const push = (min - dist) / 2;
          const ux = dx / dist;
          const uz = dz / dist;
          if (!a.fixed) {
            a.x -= ux * push * (b.fixed ? 2 : 1);
            a.z -= uz * push * (b.fixed ? 2 : 1);
          }
          if (!b.fixed) {
            b.x += ux * push * (a.fixed ? 2 : 1);
            b.z += uz * push * (a.fixed ? 2 : 1);
          }
          moved = true;
        }
      }
    }
    if (!moved) {
      // Compact: pull each ring disc inward while it stays clear.
      let pulled = false;
      for (const c of circles) {
        if (c.fixed) continue;
        const d = Math.hypot(c.x, c.z);
        const nx = c.x * 0.985;
        const nz = c.z * 0.985;
        const clear = circles.every(
          (o) => o === c || Math.hypot(o.x - nx, o.z - nz) >= o.r + c.r + DISTRICT_GAP,
        );
        if (clear && d > center.radius + c.r + DISTRICT_GAP) {
          c.x = nx;
          c.z = nz;
          pulled = true;
        }
      }
      if (!pulled) break;
    }
  }

  for (const c of circles) centers.set(c.id, [c.x, c.z]);
  return centers;
}

/** Seed for a site when the caller doesn't pass one. */
export function defaultSeed(siteId) {
  return hashString(siteId);
}
