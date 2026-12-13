/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { polygonNearCircle, polygonsOverlap, rectCorners } from "./geometry.js";
import { createRng } from "./random.js";

/**
 * Street layout: the site as a town you can walk through.
 *
 * - The homepage is the town hall in the middle of a central plaza. Other
 *   pages of the main district (about, contact, …) line the plaza.
 * - Every other district is an avenue leaving the plaza. Its top section page
 *   stands at the head of the avenue and its children line both sides.
 * - A page that has children of its own (a category hub) gets a side street
 *   next to its lot; its descendants line that street.
 * - Every house faces its street with the door toward the sidewalk.
 *
 * Streets follow the URL hierarchy (the site's address system), so a page's
 * street address really is its place in the site. Overlaps are prevented by
 * construction inside a district (lots and side-street corridors are reserved
 * along each street) and between districts by pushing an avenue outward until
 * its rectangle is clear of the plaza and of every other district.
 *
 * Deterministic: no Math.random; the seed only rotates the avenue fan.
 */

export const AVENUE_W = 4.4;
export const STREET_W = 3.2;
export const SIDEWALK = 1.1;
const GAP = 0.7;
const SETBACK = SIDEWALK + 0.15;
const DISTRICT_MARGIN = 2.5;

/**
 * @param {import("@/types/graph.js").WebsiteGraph} graph
 * @param {Map<string, ReturnType<import("./houses.js").designHouse>>} designs
 * @param {number} seed
 */
export function layoutStreets(graph, designs, seed) {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const root = nodeById.get(graph.rootPageId);
  const children = urlTree(graph);
  const byImportance = (a, b) =>
    nodeById.get(b).importance - nodeById.get(a).importance || a.localeCompare(b);

  const placements = new Map();
  const streets = [];

  // ── Districts: one avenue each (main district lines the plaza) ─────────
  const districtIds = graph.districts.map((d) => d.id);
  const avenueDistricts = districtIds.filter((id) => id !== root.districtId);
  const local = avenueDistricts.map((districtId) => ({
    districtId,
    ...layoutAvenue(graph, districtId, children, designs, byImportance),
  }));

  // ── Plaza ───────────────────────────────────────────────────────────────
  const ringIds = graph.nodes
    .filter((n) => n.districtId === root.districtId && n.id !== root.id)
    .map((n) => n.id)
    .sort(byImportance);
  const rootDesign = designs.get(root.id);
  const rootRadius = Math.hypot(rootDesign.width, rootDesign.front * 2) / 2;
  const rng = createRng(seed);
  const baseAngle = -Math.PI / 2 + (rng() - 0.5) * 0.6;
  const avenueAngles = local.map((_, i) => baseAngle + (i / Math.max(1, local.length)) * Math.PI * 2);
  const gapHalfWidth = AVENUE_W / 2 + SIDEWALK + 0.8;

  let plazaRadius = Math.max(9, rootRadius + 5);
  let ring = null;
  for (let attempt = 0; attempt < 40 && !ring; attempt++) {
    ring = placeRing(ringIds, designs, plazaRadius, avenueAngles, gapHalfWidth);
    if (!ring) plazaRadius += 1.5;
  }
  const routeRadius = (rootRadius + plazaRadius) / 2;
  const ringDepth = Math.max(0, ...ringIds.map((id) => designs.get(id).front * 2));
  const clearRadius = plazaRadius + SETBACK + ringDepth + 1.5;

  placements.set(root.id, {
    x: 0,
    z: 0,
    rotationY: 0,
    streetId: "plaza",
    anchor: [0, routeRadius],
    facing: [0, 1],
  });
  for (const r of ring ?? []) {
    placements.set(r.id, {
      ...r,
      anchor: [Math.cos(r.angle) * routeRadius, Math.sin(r.angle) * routeRadius],
    });
  }

  // ── Place avenues around the plaza ──────────────────────────────────────
  const placedPolys = [];
  local.forEach((district, i) => {
    const angle = avenueAngles[i];
    const dir = [Math.cos(angle), Math.sin(angle)];
    const nrm = [-dir[1], dir[0]];
    let offset = plazaRadius;
    const polyAt = (o) => {
      const { minX, maxX, minZ, maxZ } = district.extent;
      return [
        [minX, minZ],
        [maxX, minZ],
        [maxX, maxZ],
        [minX, maxZ],
      ].map(([lx, lz]) => [dir[0] * (o + lx) + nrm[0] * lz, dir[1] * (o + lx) + nrm[1] * lz]);
    };
    for (let k = 0; k < 400; k++) {
      const poly = polyAt(offset);
      const clear =
        !polygonNearCircle(poly, 0, 0, clearRadius) &&
        placedPolys.every((p) => !polygonsOverlap(p, poly, DISTRICT_MARGIN));
      if (clear) break;
      offset += 2;
    }
    placedPolys.push(polyAt(offset));

    const toWorld = ([lx, lz]) => [
      dir[0] * (offset + lx) + nrm[0] * lz,
      dir[1] * (offset + lx) + nrm[1] * lz,
    ];
    const toWorldDir = ([lx, lz]) => [dir[0] * lx + nrm[0] * lz, dir[1] * lx + nrm[1] * lz];

    for (const street of district.streets) {
      const isAvenue = street.kind === "avenue";
      const start = isAvenue ? [dir[0] * plazaRadius, dir[1] * plazaRadius] : toWorld(street.start);
      const end = toWorld(street.end);
      streets.push({
        ...street,
        start,
        end,
        junction: isAvenue ? [dir[0] * routeRadius, dir[1] * routeRadius] : toWorld(street.start),
      });
    }
    for (const [id, p] of district.placements) {
      const [x, z] = toWorld([p.x, p.z]);
      const facing = toWorldDir(p.facing);
      placements.set(id, {
        x,
        z,
        rotationY: Math.atan2(facing[0], facing[1]),
        streetId: p.streetId,
        anchor: toWorld(p.anchor),
        facing,
      });
    }
  });

  return {
    placements,
    streets,
    plaza: { radius: plazaRadius, routeRadius },
    avenueAngles,
    districtLocal: local,
  };
}

/**
 * URL hierarchy inside each district: a page's parent is its longest proper
 * path prefix that exists as a page in the same district.
 */
function urlTree(graph) {
  const pathOf = (n) => new URL(n.normalizedUrl).pathname;
  const byPath = new Map(graph.nodes.map((n) => [`${n.districtId}:${pathOf(n)}`, n.id]));
  const parent = new Map();
  for (const n of graph.nodes) {
    const parts = pathOf(n).split("/").filter(Boolean);
    let found = null;
    for (let i = parts.length - 1; i >= 1 && !found; i--) {
      found = byPath.get(`${n.districtId}:/${parts.slice(0, i).join("/")}`) ?? null;
    }
    parent.set(n.id, found);
  }
  const children = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const [id, p] of parent) if (p) children.get(p).push(id);
  children.parentOf = parent;
  return children;
}

/**
 * Lay out one district in its own frame: avenue along +x from the plaza edge
 * (x = 0), houses on both sides (±z), side streets perpendicular.
 */
function layoutAvenue(graph, districtId, children, designs, byImportance) {
  const ids = graph.nodes.filter((n) => n.districtId === districtId).map((n) => n.id);
  const tops = ids.filter((id) => !children.parentOf.get(id)).sort(byImportance);

  // A single top page (e.g. /products) is the head of the avenue and its
  // children line it; otherwise every top page lines the avenue.
  let items;
  if (tops.length === 1) {
    const head = tops[0];
    items = [
      { id: head, street: false },
      ...[...children.get(head)].sort(byImportance).map((id) => ({ id, street: true })),
    ];
  } else {
    items = tops.map((id) => ({ id, street: true }));
  }
  for (const item of items) item.street = item.street && children.get(item.id).length > 0;

  const placements = new Map();
  const streets = [];
  const avenue = {
    id: `street:${districtId}`,
    kind: "avenue",
    districtId,
    hubPageId: items[0]?.id ?? null,
    width: AVENUE_W,
    parentStreetId: "plaza",
  };

  const cursor = { 1: 4.5, [-1]: 4.5 };
  const half = AVENUE_W / 2;
  for (const item of items) {
    const side = cursor[1] <= cursor[-1] ? 1 : -1;
    const design = designs.get(item.id);
    const t = cursor[side] + design.width / 2;
    // Center sits so the house front (door, awning) is on the setback line.
    placements.set(item.id, {
      x: t,
      z: side * (half + SETBACK + design.front),
      facing: [0, -side],
      streetId: avenue.id,
      anchor: [t, 0],
    });
    cursor[side] += design.width + GAP;

    if (item.street) {
      const descendants = flatten(item.id, children, byImportance);
      const maxFront = Math.max(...descendants.map((id) => designs.get(id).front * 2));
      const span = STREET_W + 2 * (SETBACK + maxFront) + 0.6;
      const ts = cursor[side] + span / 2;
      const street = {
        id: `street:${item.id}`,
        kind: "street",
        districtId,
        hubPageId: item.id,
        width: STREET_W,
        parentStreetId: avenue.id,
        start: [ts, 0],
      };
      // Side street runs away from the avenue on this side: direction (0, side).
      const sCursor = { 1: half + SIDEWALK + 0.4, [-1]: half + SIDEWALK + 0.4 };
      for (const id of descendants) {
        const s2 = sCursor[1] <= sCursor[-1] ? 1 : -1;
        const d = designs.get(id);
        const u = sCursor[s2] + d.width / 2;
        // Perpendicular of (0, side) is (-side, 0); s2 picks which side of the street.
        const px = -side * s2;
        placements.set(id, {
          x: ts + px * (STREET_W / 2 + SETBACK + d.front),
          z: side * u,
          facing: [-px, 0],
          streetId: street.id,
          anchor: [ts, side * u],
        });
        sCursor[s2] += d.width + GAP;
      }
      const length = Math.max(sCursor[1], sCursor[-1]) + 1;
      street.end = [ts, side * length];
      streets.push(street);
      cursor[side] += span + GAP;
    }
  }
  avenue.start = [0, 0];
  avenue.end = [Math.max(cursor[1], cursor[-1]) + 1.5, 0];
  // A single section page names its avenue; otherwise the district does.
  const district = graph.districts.find((d) => d.id === districtId);
  avenue.name =
    tops.length === 1
      ? streetName(graph, avenue.hubPageId, "Avenue")
      : `${district.name.replace(/ (District|Pages)$/, "")} Avenue`;
  for (const s of streets) s.name = streetName(graph, s.hubPageId, "Street");
  streets.unshift(avenue);

  // Local extent of everything in this district (house footprints + streets).
  let minX = 0;
  let maxX = avenue.end[0];
  let minZ = -half;
  let maxZ = half;
  for (const [id, p] of placements) {
    const d = designs.get(id);
    for (const [x, z] of rectCorners(p.x, p.z, d.width, d.front * 2, Math.atan2(p.facing[0], p.facing[1]))) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  for (const s of streets) {
    for (const [x, z] of [s.start, s.end]) {
      minX = Math.min(minX, x - s.width);
      maxX = Math.max(maxX, x + s.width);
      minZ = Math.min(minZ, z - s.width);
      maxZ = Math.max(maxZ, z + s.width);
    }
  }
  return { placements, streets, extent: { minX: Math.max(minX, 3), maxX, minZ, maxZ } };
}

/** Descendants in reading order: each child followed by its own subtree. */
function flatten(id, children, byImportance) {
  const out = [];
  for (const child of [...children.get(id)].sort(byImportance)) {
    out.push(child, ...flatten(child, children, byImportance));
  }
  return out;
}

function streetName(graph, pageId, suffix) {
  const node = graph.nodes.find((n) => n.id === pageId);
  const title = (node?.title ?? "").split(/[—|–:-]/)[0].trim();
  return title ? `${title} ${suffix}` : suffix;
}

/**
 * Houses around the plaza, facing the center, skipping the avenue mouths.
 * Returns null when they don't fit at this radius.
 */
function placeRing(ids, designs, plazaRadius, avenueAngles, gapHalfWidth) {
  if (ids.length === 0) return [];
  const gaps = avenueAngles.map((a) => [a, gapHalfWidth / plazaRadius]);
  const blocked = (a0, a1) =>
    gaps.some(([g, h]) => {
      for (const k of [-1, 0, 1]) {
        const c = g + k * Math.PI * 2;
        if (a1 > c - h && a0 < c + h) return true;
      }
      return false;
    });
  const start = (avenueAngles[0] ?? 0) + gaps[0]?.[1] + 0.02;
  let a = Number.isFinite(start) ? start : 0;
  const end = a + Math.PI * 2;
  const placed = [];
  for (const id of ids) {
    const d = designs.get(id);
    const r = plazaRadius + SETBACK + d.front;
    const span = (d.width + GAP) / r;
    let guard = 0;
    while (blocked(a, a + span) && guard++ < 400) a += 0.01;
    if (a + span > end) return null;
    const mid = a + span / 2;
    const out = [Math.cos(mid), Math.sin(mid)];
    const facing = [-out[0], -out[1]];
    placed.push({
      id,
      x: out[0] * r,
      z: out[1] * r,
      rotationY: Math.atan2(facing[0], facing[1]),
      streetId: "plaza",
      anchor: null,
      angle: mid,
      facing,
    });
    a += span;
  }
  return placed;
}
