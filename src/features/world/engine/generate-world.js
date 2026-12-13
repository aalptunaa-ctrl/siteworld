/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createContentScale, designBuilding } from "./buildings.js";
import { withCityIntel } from "./city-intel.js";
import { designHouse } from "./houses.js";
import { defaultSeed, layoutDistrict, layoutDistricts } from "./layout.js";
import { generateMetroWorld } from "./metro-layout.js";
import { hashString, seededRange } from "./random.js";
import { buildRoads } from "./roads.js";
import { layoutStreets, SIDEWALK } from "./street-layout.js";
import { createStreetRouter } from "./street-routes.js";

export const ENGINE_VERSION = "2.1.0";

/** Layouts the engine can generate. "street" is the walkable town. */
export const implementedLayouts = ["street", "metropolis", "organic"];

/**
 * WebsiteGraph → GeneratedWorld. Pure and deterministic: the same graph and
 * seed always produce the same world, so a saved world can be regenerated
 * and two people exploring the same scan see the same city.
 *
 * @param {import("@/types/graph.js").WebsiteGraph} graph
 * @param {{ seed?: number, layout?: import("@/types/world.js").LayoutStyle }} [options]
 * @returns {import("@/types/world.js").GeneratedWorld & { hiddenEdgeCount: number }}
 */
export function generateWorld(graph, { seed = defaultSeed(graph.siteId), layout = "metropolis" } = {}) {
  return withCityIntel(generateLayout(graph, seed, layout), graph);
}

function generateLayout(graph, seed, layout) {
  if (!implementedLayouts.includes(layout)) {
    throw new Error(
      `Layout "${layout}" is not implemented yet; available: ${implementedLayouts.join(", ")}.`,
    );
  }
  if (layout === "street") return generateStreetWorld(graph, seed);
  if (layout === "metropolis") return generateMetroWorld(graph, seed, ENGINE_VERSION);

  const contentScale = createContentScale(graph.nodes.map((n) => n.contentSize));
  const designs = new Map(graph.nodes.map((n) => [n.id, designBuilding(n, contentScale(n.contentSize))]));

  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  // 1. Lay out each district locally.
  const rootDistrictId = nodeById.get(graph.rootPageId).districtId;
  const local = new Map();
  for (const district of graph.districts) {
    const items = district.pageIds.map((id) => {
      const node = nodeById.get(id);
      const design = designs.get(id);
      return {
        id,
        parentId: node.parentId,
        // The root always leads its district so it lands at the world origin.
        importance: id === graph.rootPageId ? 2 : node.importance,
        radius: Math.hypot(design.width, design.depth) / 2,
      };
    });
    local.set(district.id, layoutDistrict(items, seed ^ hashString(district.id)));
  }

  // 2. Arrange districts: the root's district in the center.
  const ordered = [
    ...graph.districts.filter((d) => d.id === rootDistrictId),
    ...graph.districts.filter((d) => d.id !== rootDistrictId),
  ].map((d) => ({ id: d.id, radius: local.get(d.id).radius, weight: d.pageIds.length }));
  const centers = layoutDistricts(ordered, seed);

  // 3. Buildings in world space.
  const buildings = [];
  const placed = new Map();
  for (const node of graph.nodes) {
    const design = designs.get(node.id);
    const center = centers.get(node.districtId);
    const [lx, lz] = local.get(node.districtId).positions.get(node.id);
    const x = round(center[0] + lx);
    const z = round(center[1] + lz);
    // Face roughly toward the district center, with a little variation.
    const facing = lx === 0 && lz === 0 ? 0 : Math.atan2(lx, lz);
    const rotationY = round(snapAngle(facing) + seededRange(`${node.id}:rot`, -0.12, 0.12));
    const building = {
      id: `b:${node.id}`,
      pageId: node.id,
      districtId: node.districtId,
      pageType: node.pageType,
      archetype: design.archetype,
      position: [x, 0, z],
      size: [round(design.width), round(design.height), round(design.depth)],
      rotationY,
      blocks: design.blocks,
      seed: hashString(node.id) % 10007,
      litRatio: design.litRatio,
    };
    buildings.push(building);
    placed.set(node.id, {
      position: building.position,
      height: design.height,
      radius: Math.hypot(design.width, design.depth) / 2,
    });
  }

  // 4. Roads and districts.
  const { roads, hiddenEdgeCount } = buildRoads(graph, placed);
  const districts = graph.districts.map((d) => ({
    id: d.id,
    name: d.name,
    description: d.description,
    colorKey: d.colorKey,
    center: centers.get(d.id),
    radius: round(local.get(d.id).radius),
    buildingIds: d.pageIds.map((id) => `b:${id}`),
    isFallback: d.isFallback,
  }));

  // 5. Bounds over district discs (they contain every building).
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let maxY = 0;
  for (const d of districts) {
    minX = Math.min(minX, d.center[0] - d.radius);
    maxX = Math.max(maxX, d.center[0] + d.radius);
    minZ = Math.min(minZ, d.center[1] - d.radius);
    maxZ = Math.max(maxZ, d.center[1] + d.radius);
  }
  for (const b of buildings) maxY = Math.max(maxY, b.size[1]);
  const radius = Math.max(...districts.map((d) => Math.hypot(d.center[0], d.center[1]) + d.radius));

  return {
    id: `world:${graph.siteId}:${seed}`,
    siteId: graph.siteId,
    source: graph.source,
    layout,
    seed,
    rootBuildingId: `b:${graph.rootPageId}`,
    buildings,
    roads,
    districts,
    bounds: { min: [minX, 0, minZ], max: [maxX, maxY, maxZ], radius },
    engineVersion: ENGINE_VERSION,
    hiddenEdgeCount,
  };
}

/**
 * Walkable town: houses on streets, a plaza at the center, street lamps.
 * See `street-layout.js` for the rules.
 */
function generateStreetWorld(graph, seed) {
  const contentScale = createContentScale(graph.nodes.map((n) => n.contentSize));
  const designs = new Map(graph.nodes.map((n) => [n.id, designHouse(n, contentScale(n.contentSize))]));
  const layout = layoutStreets(graph, designs, seed);

  const buildings = [];
  const placed = new Map();
  const doorPoints = new Map();
  for (const node of graph.nodes) {
    const design = designs.get(node.id);
    const p = layout.placements.get(node.id);
    const [fx, fz] = p.facing;
    const door = [p.x + fx * design.doorZ, p.z + fz * design.doorZ];
    // Where a visitor stands to enter: on the sidewalk in front of the door.
    const step = design.front + SIDEWALK * 0.6;
    doorPoints.set(node.id, [p.x + fx * step, p.z + fz * step]);
    buildings.push({
      id: `b:${node.id}`,
      pageId: node.id,
      districtId: node.districtId,
      pageType: node.pageType,
      archetype: design.archetype,
      position: [round(p.x), 0, round(p.z)],
      size: [round(design.width), round(design.height), round(design.depth)],
      rotationY: round(p.rotationY),
      blocks: design.blocks,
      seed: hashString(node.id) % 10007,
      litRatio: design.litRatio,
      front: round(design.front),
      streetId: p.streetId,
      door: {
        position: [round(door[0]), 0, round(door[1])],
        facing: [round(fx), round(fz)],
        step: doorPoints.get(node.id).map(round),
      },
    });
    placed.set(node.id, {
      position: [p.x, 0, p.z],
      height: design.height,
      radius: Math.hypot(design.width, design.depth) / 2,
    });
  }

  const router = createStreetRouter(layout, doorPoints);
  const { roads, hiddenEdgeCount } = buildRoads(graph, placed, { streetPath: router });

  const streets = layout.streets.map((st) => ({
    id: st.id,
    kind: st.kind,
    name: st.name,
    districtId: st.districtId,
    hubPageId: st.hubPageId,
    width: st.width,
    start: st.start.map(round),
    end: st.end.map(round),
    parentStreetId: st.parentStreetId,
  }));

  // Districts: houses' centroid and spread, label at the avenue entrance.
  const byId = new Map(buildings.map((b) => [b.pageId, b]));
  const districts = graph.districts.map((d) => {
    const pts = d.pageIds.map((id) => byId.get(id).position);
    const cx = pts.reduce((sum, p) => sum + p[0], 0) / pts.length;
    const cz = pts.reduce((sum, p) => sum + p[2], 0) / pts.length;
    const radius = Math.max(8, ...pts.map((p) => Math.hypot(p[0] - cx, p[2] - cz) + 4));
    const avenue = layout.streets.find((st) => st.kind === "avenue" && st.districtId === d.id);
    let labelPosition;
    if (avenue) {
      // A sign hanging over the middle of the avenue.
      labelPosition = [(avenue.start[0] + avenue.end[0]) / 2, 3.6, (avenue.start[1] + avenue.end[1]) / 2];
    } else {
      labelPosition = [0, 0.3, layout.plaza.radius - 1];
    }
    return {
      id: d.id,
      name: d.name,
      description: d.description,
      colorKey: d.colorKey,
      center: [round(cx), round(cz)],
      radius: round(radius),
      labelPosition: labelPosition.map(round),
      buildingIds: d.pageIds.map((id) => `b:${id}`),
      isFallback: d.isFallback,
    };
  });

  const lamps = placeLamps(layout);

  let minX = -layout.plaza.radius;
  let maxX = layout.plaza.radius;
  let minZ = -layout.plaza.radius;
  let maxZ = layout.plaza.radius;
  let maxY = 0;
  for (const b of buildings) {
    const r = Math.hypot(b.size[0], b.size[2]) / 2 + 1;
    minX = Math.min(minX, b.position[0] - r);
    maxX = Math.max(maxX, b.position[0] + r);
    minZ = Math.min(minZ, b.position[2] - r);
    maxZ = Math.max(maxZ, b.position[2] + r);
    maxY = Math.max(maxY, b.size[1]);
  }
  for (const st of streets) {
    for (const [x, z] of [st.start, st.end]) {
      minX = Math.min(minX, x - 2);
      maxX = Math.max(maxX, x + 2);
      minZ = Math.min(minZ, z - 2);
      maxZ = Math.max(maxZ, z + 2);
    }
  }
  // Typical extent of the town (most houses within it) rather than the far corner.
  const distances = buildings.map((b) => Math.hypot(b.position[0], b.position[2])).sort((a, b) => a - b);
  const radius = Math.max(layout.plaza.radius + 8, distances[Math.floor(distances.length * 0.8)] ?? 0) + 4;

  return {
    id: `world:${graph.siteId}:street:${seed}`,
    siteId: graph.siteId,
    source: graph.source,
    layout: "street",
    seed,
    rootBuildingId: `b:${graph.rootPageId}`,
    buildings,
    roads,
    districts,
    streets,
    plaza: { center: [0, 0], radius: round(layout.plaza.radius) },
    lamps,
    bounds: { min: [minX, 0, minZ], max: [maxX, maxY, maxZ], radius },
    engineVersion: ENGINE_VERSION,
    hiddenEdgeCount,
  };
}

/** Street lamps along both curbs every few meters, and around the plaza. Decorative. */
function placeLamps(layout) {
  const lamps = [];
  for (const st of layout.streets) {
    const dx = st.end[0] - st.start[0];
    const dz = st.end[1] - st.start[1];
    const len = Math.hypot(dx, dz);
    if (len < 4) continue;
    const ux = dx / len;
    const uz = dz / len;
    const off = st.width / 2 + 0.35;
    let side = 1;
    for (let t = 3; t < len - 1; t += 6.5) {
      lamps.push([
        round(st.start[0] + ux * t - uz * off * side),
        round(st.start[1] + uz * t + ux * off * side),
      ]);
      side = -side;
    }
  }
  const r = layout.plaza.radius - 0.4;
  const mouths = layout.avenueAngles;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 9) {
    const nearMouth = mouths.some((m) => Math.abs(Math.atan2(Math.sin(a - m), Math.cos(a - m))) < 0.35);
    if (!nearMouth) lamps.push([round(Math.cos(a) * r), round(Math.sin(a) * r)]);
  }
  return lamps;
}

/** Snap to the nearest quarter turn so blocks read as a street grid. */
function snapAngle(angle) {
  const quarter = Math.PI / 2;
  return Math.round(angle / quarter) * quarter;
}

function round(v) {
  return Math.round(v * 1000) / 1000;
}
