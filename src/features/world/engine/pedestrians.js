/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createRng, hashString } from "./random.js";

/**
 * People walking the city's links. Each walker belongs to one ground street
 * road (a real link between two pages) and paces it door to door, keeping to
 * the right-hand side of the street. Busier pages draw more walkers. On a
 * broken link the walker stops at the barrier and turns back.
 *
 * They show links, not visitors: nothing here claims measured traffic.
 * Each walker paces the last stretch of its link, near the linked page.
 * Plain JavaScript, no Three.js — the renderer only reads x, z, yaw, phase.
 */

const LANE = 0.85; // distance from the street centerline
const RAMP = 1.6; // distance over which a walker moves from the door to its lane
const STRIDE = 7.5; // leg-swing radians per unit walked
const TURN_RATE = 7;
const SPAN = 22; // longest stretch of a route one walker paces

/**
 * @param {{ roads: any[] }} world
 * @param {{ max: number, weightOf?: (road: any) => number, brokenEnd?: (road: any) => "start" | "end" | null }} options
 */
export function planWalkers(world, { max, weightOf = () => 0, brokenEnd = () => null }) {
  if (!max) return [];
  const roads = world.roads
    .filter((r) => r.kind === "street" && r.path.length >= 2)
    .map((r) => ({ road: r, weight: weightOf(r) }))
    .sort((a, b) => b.weight - a.weight || a.road.id.localeCompare(b.road.id));

  const out = [];
  for (const { road, weight } of roads) {
    const track = makeTrack(road.path);
    if (track.length < 3) continue;
    const end = road.isBroken ? (brokenEnd(road) ?? "end") : null;
    const n = 1 + Math.round(Math.min(1, Math.max(0, weight)) * 2);
    const rng = createRng(hashString(road.id));
    for (let k = 0; k < n && out.length < max; k++) {
      // Each walker turns a little short of the door, so a busy door gets a
      // small crowd rather than everyone on one spot.
      // Only the stretch toward the linked page: every route leaves through
      // the plaza, and walking whole routes would pile everyone up there.
      const L = track.length;
      let hi = end === "end" ? L * 0.8 : L - (0.3 + rng() * 1.1);
      let lo = Math.max(0.3 + rng() * 1.1, hi - SPAN * (0.7 + rng() * 0.6));
      if (end === "start") {
        lo = L * 0.2;
        hi = Math.min(hi, lo + SPAN);
      }
      if (hi - lo < 1) continue;
      const s = lo + ((k + rng() * 0.6) / n) * (hi - lo);
      const dir = rng() < 0.5 ? 1 : -1;
      out.push({
        track,
        lo,
        hi,
        s,
        k: 0,
        dir,
        next: dir,
        wait: 0,
        speed: 0.62 + rng() * 0.36,
        lane: LANE * (0.55 + rng() * 0.95),
        lat: LANE * dir,
        scale: 0.9 + rng() * 0.18,
        look: rng(),
        x: 0,
        z: 0,
        yaw: 0,
        phase: rng() * Math.PI * 2,
        amp: 0.5,
      });
    }
    if (out.length >= max) break;
  }
  for (const w of out) {
    place(w);
    w.yaw = w.heading;
  }
  return out;
}

/** Advance one walker by `dt` seconds. */
export function stepWalker(w, dt) {
  if (dt <= 0) return;
  if (w.wait > 0) {
    w.wait -= dt;
    w.amp += (0 - w.amp) * Math.min(1, dt * 8);
    if (w.wait <= 0) w.dir = w.next;
  } else {
    w.s += w.dir * w.speed * dt;
    if (w.s >= w.hi || w.s <= w.lo) {
      w.s = Math.min(w.hi, Math.max(w.lo, w.s));
      // At a door: a short look around. At a barrier: a longer pause.
      const atDoor = w.s === w.hi ? w.hi > w.track.length * 0.85 : w.lo < w.track.length * 0.15;
      w.wait = atDoor ? 1.2 + w.look * 2.5 : 1.8;
      w.next = -w.dir;
    }
    w.phase += w.speed * dt * STRIDE;
    w.amp += (0.55 - w.amp) * Math.min(1, dt * 6);
  }
  w.lat += (w.lane * w.dir - w.lat) * Math.min(1, dt * 1.4);
  place(w);
  let d = w.heading - w.yaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  w.yaw += d * Math.min(1, dt * TURN_RATE);
}

/** Position on the track, pushed sideways into the lane. */
function place(w) {
  const t = w.track;
  const pts = t.points;
  while (w.k < pts.length - 2 && t.cum[w.k + 1] < w.s) w.k++;
  while (w.k > 0 && t.cum[w.k] > w.s) w.k--;
  const k = w.k;
  const seg = t.cum[k + 1] - t.cum[k] || 1;
  const f = Math.min(1, Math.max(0, (w.s - t.cum[k]) / seg));
  const a = pts[k];
  const b = pts[k + 1];
  const nx = t.normals[k][0] + (t.normals[k + 1][0] - t.normals[k][0]) * f;
  const nz = t.normals[k][1] + (t.normals[k + 1][1] - t.normals[k][1]) * f;
  const ramp = Math.min(1, 0.35 + Math.min(w.s, t.length - w.s) / RAMP);
  const lat = w.lat * ramp;
  w.x = a[0] + (b[0] - a[0]) * f + nx * lat;
  w.z = a[1] + (b[1] - a[1]) * f + nz * lat;
  // Facing: along the street in the walking direction (it flips after a pause).
  w.heading = Math.atan2((b[0] - a[0]) * w.dir, (b[1] - a[1]) * w.dir);
}

/** A road path as a 2D polyline with arc lengths and smoothed side normals. */
export function makeTrack(path) {
  const points = path.map((p) => [p[0], p[2]]);
  const cum = [0];
  for (let i = 1; i < points.length; i++)
    cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const segNormal = (i) => {
    const dx = points[i + 1][0] - points[i][0];
    const dz = points[i + 1][1] - points[i][1];
    const l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l];
  };
  const normals = points.map((_, i) => {
    const a = segNormal(Math.max(0, i - 1));
    const b = segNormal(Math.min(points.length - 2, i));
    const x = a[0] + b[0];
    const z = a[1] + b[1];
    const l = Math.hypot(x, z);
    return l < 1e-6 ? b : [x / l, z / l];
  });
  return { points, cum, normals, length: cum.at(-1) };
}
