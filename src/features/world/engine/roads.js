/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { seededRange } from "./random.js";

/**
 * Roads from graph edges.
 *
 * - Streets (ground level) follow the navigation hierarchy: each page's BFS
 *   parent link. A link back along the same street makes it two-way.
 * - Arcs (elevated) are the remaining in-content links between pages.
 * - Site-wide menu and footer links (linkType navigation/footer) that aren't
 *   part of the hierarchy are counted in the graph but not drawn one by one —
 *   every page links to them, and drawing them would bury the structure.
 */

const STREET_SAMPLES = 14;
const ARC_SAMPLES = 24;
const STREET_Y = 0.05;

/**
 * @param {import("@/types/graph.js").WebsiteGraph} graph
 * @param {Map<string, { position: [number, number, number], height: number, radius: number }>} placed by page id
 * @returns {{ roads: import("@/types/world.js").WorldRoad[], hiddenEdgeCount: number }}
 */
export function buildRoads(graph, placed, { streetPath } = {}) {
  const roads = [];
  const byPair = new Map();
  const treeKey = new Set(graph.nodes.filter((n) => n.parentId).map((n) => pairKey(n.parentId, n.id)));
  const parentOf = new Map(graph.nodes.map((n) => [n.id, n.parentId]));
  let hiddenEdgeCount = 0;

  const sorted = [...graph.edges].sort((a, b) => a.id.localeCompare(b.id));
  for (const edge of sorted) {
    const key = pairKey(edge.sourcePageId, edge.targetPageId);
    const existing = byPair.get(key);
    if (existing) {
      // The reverse direction of an existing road: make it two-way.
      if (existing.fromBuildingId !== `b:${edge.sourcePageId}`) existing.bidirectional = true;
      existing.edgeIds.push(edge.id);
      existing.isBroken ||= edge.isBroken;
      continue;
    }
    const isStreet = treeKey.has(key);
    const isSiteWide = edge.linkType === "navigation" || edge.linkType === "footer";
    if (!isStreet && isSiteWide) {
      hiddenEdgeCount++;
      continue;
    }
    const a = placed.get(edge.sourcePageId);
    const b = placed.get(edge.targetPageId);
    if (!a || !b) continue;

    // Streets always run parent → child so their flow reads outward.
    const forward = !isStreet || parentOf.get(edge.targetPageId) === edge.sourcePageId;
    const from = forward ? a : b;
    const to = forward ? b : a;
    const fromId = forward ? edge.sourcePageId : edge.targetPageId;
    const toId = forward ? edge.targetPageId : edge.sourcePageId;

    const road = {
      id: `r:${key}`,
      edgeIds: [edge.id],
      fromBuildingId: `b:${fromId}`,
      toBuildingId: `b:${toId}`,
      kind: isStreet ? "street" : "arc",
      path: isStreet
        ? streetPath
          ? streetPath(fromId, toId)
          : groundPath(from, to, key)
        : arcPath(from, to, key),
      isBroken: edge.isBroken,
      bidirectional: !forward,
    };
    byPair.set(key, road);
    roads.push(road);
  }
  return { roads, hiddenEdgeCount };
}

function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Gently curved ground path from footprint edge to footprint edge. */
function groundPath(from, to, key) {
  const [ax, , az] = from.position;
  const [bx, , bz] = to.position;
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const start = [ax + ux * from.radius * 0.7, az + uz * from.radius * 0.7];
  const end = [bx - ux * to.radius * 0.7, bz - uz * to.radius * 0.7];
  const bend = seededRange(key, -0.12, 0.12) * len;
  const control = [(start[0] + end[0]) / 2 - uz * bend, (start[1] + end[1]) / 2 + ux * bend];
  return sampleQuadratic(
    [start[0], STREET_Y, start[1]],
    [control[0], STREET_Y, control[1]],
    [end[0], STREET_Y, end[1]],
    STREET_SAMPLES,
  );
}

/** Elevated arc between rooftops; taller for longer spans so arcs fan out. */
function arcPath(from, to, key) {
  const [ax, , az] = from.position;
  const [bx, , bz] = to.position;
  const len = Math.hypot(bx - ax, bz - az);
  const start = [ax, from.height, az];
  const end = [bx, to.height, bz];
  const peak = Math.max(from.height, to.height) + 1.2 + len * seededRange(key, 0.16, 0.26);
  const control = [(ax + bx) / 2, peak * 2 - (from.height + to.height) / 2, (az + bz) / 2];
  return sampleQuadratic(start, control, end, ARC_SAMPLES);
}

function sampleQuadratic(p0, p1, p2, samples) {
  const points = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const u = 1 - t;
    points.push([
      round(u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0]),
      round(u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]),
      round(u * u * p0[2] + 2 * u * t * p1[2] + t * t * p2[2]),
    ]);
  }
  return points;
}

function round(v) {
  return Math.round(v * 1000) / 1000;
}
