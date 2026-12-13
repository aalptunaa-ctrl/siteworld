/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createContentScale } from "./buildings.js";
import { hashString } from "./random.js";
import { buildRoads } from "./roads.js";
import { designTower } from "./towers.js";

/**
 * Metropolis layout: a Manhattan-style grid of city blocks.
 *
 * - The homepage stands alone on the central block (0, 0).
 * - Blocks are visited ring by ring around the center; each district owns an
 *   angular sector, so districts form contiguous neighbourhoods radiating
 *   from downtown, and their most important pages sit closest to it.
 * - A block holds four lots; every tower faces the street on its side.
 * - Blocks that no district needs become parks.
 * - Orphan and unreachable pages (no page links to them) stand on an island
 *   across a canal, outside the grid. A one-way bridge appears only when
 *   island pages link into the city.
 * - Streets that carry the most navigation-menu links are boulevards.
 *
 * Overlaps are impossible by construction: lots are fixed cells inside a
 * block and towers are designed to fit a lot. Deterministic per graph + seed.
 */

export const BLOCK = 16;
export const STREET = 5;
export const PITCH = BLOCK + STREET;
const SIDEWALK = 1.2;
const LOT_OFFSETS = [
  [-4, 4],
  [4, 4],
  [-4, -4],
  [4, -4],
];

const ORDINAL = (n) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

export function generateMetroWorld(graph, seed, engineVersion) {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const contentScale = createContentScale(graph.nodes.map((n) => n.contentSize));
  const designs = new Map(graph.nodes.map((n) => [n.id, designTower(n, contentScale(n.contentSize))]));
  const root = nodeById.get(graph.rootPageId);
  const isOutskirt = (n) => n.id !== root.id && (n.isOrphan || n.depth === null);
  const outskirtIds = new Set(graph.nodes.filter(isOutskirt).map((n) => n.id));

  // Pages per district, most important first (root excluded: it gets block 0,0).
  const districts = graph.districts
    .map((d) => ({
      id: d.id,
      pages: d.pageIds
        .filter((id) => id !== root.id && !outskirtIds.has(id))
        .sort((a, b) => nodeById.get(b).importance - nodeById.get(a).importance || a.localeCompare(b)),
    }))
    .filter((d) => d.pages.length > 0);
  const need = new Map(districts.map((d) => [d.id, Math.ceil(d.pages.length / LOT_OFFSETS.length)]));
  const totalNeed = [...need.values()].reduce((a, b) => a + b, 0) || 1;

  // Angular sectors proportional to each district's size.
  const startAngle = ((seed % 360) / 360) * Math.PI * 2;
  let acc = 0;
  const sectors = districts.map((d) => {
    const from = acc;
    acc += need.get(d.id) / totalNeed;
    return { id: d.id, from, to: acc };
  });
  const sectorOf = (angle) => {
    const f = ((((angle - startAngle) / (Math.PI * 2)) % 1) + 1) % 1;
    return sectors.findIndex((s) => f >= s.from && f < s.to);
  };

  const blocksOf = new Map(districts.map((d) => [d.id, []]));
  const parks = [];
  const remaining = new Map(need);
  for (let r = 1; r < 200 && [...remaining.values()].some((v) => v > 0); r++) {
    const ring = [];
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) ring.push([i, j]);
    ring.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
    for (const [i, j] of ring) {
      let idx = sectorOf(Math.atan2(j, i));
      if (idx < 0) idx = sectors.length - 1;
      // A full district hands the block to a neighbouring sector that still needs space.
      let chosen = null;
      for (const k of [idx, idx + 1, idx - 1]) {
        const s = sectors[(k + sectors.length) % sectors.length];
        if (s && remaining.get(s.id) > 0) {
          chosen = s.id;
          break;
        }
      }
      if (chosen) {
        blocksOf.get(chosen).push([i, j]);
        remaining.set(chosen, remaining.get(chosen) - 1);
      } else if (r <= 6) {
        parks.push([i, j]);
      }
    }
  }

  // ── Towers on lots ──────────────────────────────────────────────────────
  const placements = new Map();
  const place = (id, bx, bz, lx, lz) => {
    const design = designs.get(id);
    const side = lz >= 0 ? 1 : -1; // face the street on the near side of the block
    const frontLine = BLOCK / 2 - SIDEWALK;
    const cz = bz + side * (frontLine - design.front);
    const cx = bx + lx;
    placements.set(id, {
      x: cx,
      z: cz,
      facing: [0, side],
      streetZ: bz + side * (PITCH / 2),
      block: [bx, bz],
    });
  };
  placements.set(root.id, {
    x: 0,
    z: BLOCK / 2 - SIDEWALK - designs.get(root.id).front,
    facing: [0, 1],
    streetZ: PITCH / 2,
    block: [0, 0],
  });
  for (const d of districts) {
    const blocks = blocksOf.get(d.id);
    d.pages.forEach((id, n) => {
      const [i, j] = blocks[Math.floor(n / LOT_OFFSETS.length)];
      const [lx, lz] = LOT_OFFSETS[n % LOT_OFFSETS.length];
      place(id, i * PITCH, j * PITCH, lx, lz);
    });
  }

  // ── City grid extent ────────────────────────────────────────────────────
  const cells = [[0, 0], ...[...blocksOf.values()].flat(), ...parks];
  const minI = Math.min(...cells.map((c) => c[0]));
  const maxI = Math.max(...cells.map((c) => c[0]));
  const minJ = Math.min(...cells.map((c) => c[1]));
  const maxJ = Math.max(...cells.map((c) => c[1]));

  // ── Outskirts island: pages nothing links to, across a canal ────────────
  const outskirts = graph.nodes
    .filter((n) => outskirtIds.has(n.id))
    .sort(
      (a, b) =>
        a.districtId.localeCompare(b.districtId) || b.importance - a.importance || a.id.localeCompare(b.id),
    );
  const islandBlocks = [];
  if (outskirts.length) {
    const nBlocks = Math.ceil(outskirts.length / LOT_OFFSETS.length);
    const rows = Math.max(1, Math.min(maxJ - minJ + 1, Math.ceil(Math.sqrt(nBlocks))));
    const jStart = -Math.floor((rows - 1) / 2);
    for (let k = 0; k < nBlocks; k++)
      islandBlocks.push([maxI + 2 + Math.floor(k / rows), jStart + (k % rows)]);
    outskirts.forEach((n, idx) => {
      const [i, j] = islandBlocks[Math.floor(idx / LOT_OFFSETS.length)];
      const [lx, lz] = LOT_OFFSETS[idx % LOT_OFFSETS.length];
      place(n.id, i * PITCH, j * PITCH, lx, lz);
    });
  }

  const buildings = [];
  const placed = new Map();
  const doorPoints = new Map();
  for (const node of graph.nodes) {
    const design = designs.get(node.id);
    const p = placements.get(node.id);
    const [fx, fz] = p.facing;
    const door = [p.x + fx * design.doorZ, p.z + fz * design.doorZ];
    const step = [p.x + fx * (design.front + SIDEWALK * 0.6), p.z + fz * (design.front + SIDEWALK * 0.6)];
    doorPoints.set(node.id, step);
    buildings.push({
      id: `b:${node.id}`,
      pageId: node.id,
      districtId: node.districtId,
      pageType: node.pageType,
      archetype: design.archetype,
      position: [round(p.x), 0, round(p.z)],
      size: [round(design.width), round(design.height), round(design.depth)],
      rotationY: fz > 0 ? 0 : Math.PI,
      blocks: design.blocks,
      seed: hashString(node.id) % 10007,
      litRatio: design.litRatio,
      front: round(design.front),
      streetId: `street:z:${Math.round(p.streetZ / PITCH - 0.5)}`,
      door: { position: [round(door[0]), 0, round(door[1])], facing: [fx, fz], step: step.map(round) },
    });
    placed.set(node.id, {
      position: [p.x, 0, p.z],
      height: design.height,
      radius: Math.hypot(design.width, design.depth) / 2,
    });
  }

  // ── Street grid over the occupied area ───────────────────────────────────
  const x0 = (minI - 0.5) * PITCH;
  const x1 = (maxI + 0.5) * PITCH;
  const z0 = (minJ - 0.5) * PITCH;
  const z1 = (maxJ + 0.5) * PITCH;
  const streets = [];
  for (let i = minI - 1; i <= maxI; i++) {
    const x = (i + 0.5) * PITCH;
    streets.push({
      id: `street:x:${i}`,
      kind: "avenue",
      name: `${ORDINAL(i - minI + 2)} Avenue`,
      width: STREET,
      start: [x, z0],
      end: [x, z1],
      parentStreetId: null,
      districtId: null,
      hubPageId: null,
    });
  }
  for (let j = minJ - 1; j <= maxJ; j++) {
    const z = (j + 0.5) * PITCH;
    streets.push({
      id: `street:z:${j}`,
      kind: "street",
      name: `${ORDINAL(j - minJ + 2)} Street`,
      width: STREET,
      start: [x0, z],
      end: [x1, z],
      parentStreetId: null,
      districtId: null,
      hubPageId: null,
    });
  }

  // Island streets: a separate small grid, not connected to the city's.
  let outskirtsInfo = null;
  if (islandBlocks.length) {
    const iMin = maxI + 2;
    const iMax = Math.max(...islandBlocks.map((b) => b[0]));
    const jLo = Math.min(...islandBlocks.map((b) => b[1]));
    const jHi = Math.max(...islandBlocks.map((b) => b[1]));
    const ix0 = (iMin - 0.5) * PITCH;
    const ix1 = (iMax + 0.5) * PITCH;
    const iz0 = (jLo - 0.5) * PITCH;
    const iz1 = (jHi + 0.5) * PITCH;
    for (let i = iMin - 1; i <= iMax; i++) {
      streets.push({
        id: `street:x:${i}`,
        kind: "avenue",
        name: `Outskirts Lane ${i - iMin + 2}`,
        width: STREET,
        start: [(i + 0.5) * PITCH, iz0],
        end: [(i + 0.5) * PITCH, iz1],
        parentStreetId: null,
        districtId: null,
        hubPageId: null,
        outskirts: true,
      });
    }
    for (let j = jLo - 1; j <= jHi; j++) {
      streets.push({
        id: `street:z:${j}:outskirts`,
        kind: "street",
        name: `Outskirts Row ${j - jLo + 2}`,
        width: STREET,
        start: [ix0, (j + 0.5) * PITCH],
        end: [ix1, (j + 0.5) * PITCH],
        parentStreetId: null,
        districtId: null,
        hubPageId: null,
        outskirts: true,
      });
    }
    // Island buildings face island streets.
    for (const b of buildings) {
      if (outskirtIds.has(b.pageId)) b.streetId = `${b.streetId}:outskirts`;
    }
    const canal = {
      x0: round(x1 + STREET / 2 + SIDEWALK + 0.6),
      x1: round(ix0 - STREET / 2 - SIDEWALK - 0.6),
      z0: round(Math.min(z0, iz0) - PITCH / 2),
      z1: round(Math.max(z1, iz1) + PITCH / 2),
    };
    // Links between the island and the city (orphans have none coming in by definition).
    let out = 0;
    let into = 0;
    for (const e of graph.edges) {
      const fromIsland = outskirtIds.has(e.sourcePageId);
      const toIsland = outskirtIds.has(e.targetPageId);
      if (fromIsland && !toIsland) out++;
      if (!fromIsland && toIsland) into++;
    }
    const bridges = [];
    if (out + into > 0) {
      // Cross on the island street closest to downtown that the city grid also has.
      let bj = null;
      for (let j = jLo - 1; j <= jHi; j++) {
        if (j < minJ - 1 || j > maxJ) continue;
        if (bj === null || Math.abs(j + 0.5) < Math.abs(bj + 0.5)) bj = j;
      }
      if (bj !== null) {
        const z = (bj + 0.5) * PITCH;
        bridges.push({
          start: [round(x1), round(z)],
          end: [round(ix0), round(z)],
          width: STREET - 1,
          linksOut: out,
          linksIn: into,
        });
      }
    }
    outskirtsInfo = {
      pageIds: outskirts.map((n) => n.id),
      bounds: [round(ix0), round(iz0), round(ix1), round(iz1)],
      labelPosition: [round((ix0 + ix1) / 2), 3, round(iz1 + 2)],
      canal,
      bridges,
      linksOut: out,
      linksIn: into,
    };
  }

  // Navigation-menu links, routed along the grid like any trip: the streets
  // they use most become boulevards (major roads).
  const navLoad = new Map();
  const bump = (id) => navLoad.set(id, (navLoad.get(id) ?? 0) + 1);
  for (const e of graph.edges) {
    if (e.linkType !== "navigation" || e.isBroken) continue;
    if (outskirtIds.has(e.sourcePageId) || outskirtIds.has(e.targetPageId)) continue;
    const a = placements.get(e.sourcePageId);
    const b = placements.get(e.targetPageId);
    if (!a || !b) continue;
    const ja = Math.round(a.streetZ / PITCH - 0.5);
    const jb = Math.round(b.streetZ / PITCH - 0.5);
    bump(`street:z:${ja}`);
    if (ja !== jb) {
      const sa = doorPoints.get(e.sourcePageId);
      const sb = doorPoints.get(e.targetPageId);
      const xv = a.block[0] + (sb[0] >= sa[0] ? PITCH / 2 : -PITCH / 2);
      bump(`street:x:${Math.round(xv / PITCH - 0.5)}`);
      bump(`street:z:${jb}`);
    }
  }
  const maxLoad = Math.max(0, ...navLoad.values());
  // The few busiest menu corridors (at most four, at least half the peak load).
  const busiest = [...navLoad.entries()]
    .filter(([, load]) => maxLoad >= 3 && load >= Math.max(3, maxLoad * 0.5))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(([id]) => id);
  for (const st of streets) {
    st.navLinks = navLoad.get(st.id) ?? 0;
    if (busiest.includes(st.id)) st.kind = "boulevard";
  }

  // ── Roads: navigation links routed along the grid ────────────────────────
  const route = (fromId, toId) => {
    const a = placements.get(fromId);
    const b = placements.get(toId);
    const sa = doorPoints.get(fromId);
    const sb = doorPoints.get(toId);
    const pts = [sa, [sa[0], a.streetZ]];
    if (a.streetZ !== b.streetZ) {
      // Turn onto the avenue beside A's block, on the side toward B.
      const xv = a.block[0] + (sb[0] >= sa[0] ? PITCH / 2 : -PITCH / 2);
      pts.push([xv, a.streetZ], [xv, b.streetZ]);
    }
    pts.push([sb[0], b.streetZ], sb);
    return densify(pts);
  };
  const { roads, hiddenEdgeCount } = buildRoads(graph, placed, { streetPath: route });

  // ── Districts (for labels, camera and legend) ────────────────────────────
  const worldDistricts = graph.districts.map((d) => {
    const pts = d.pageIds.map((id) => placements.get(id));
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
    const radius = Math.max(BLOCK, ...pts.map((p) => Math.hypot(p.x - cx, p.z - cz) + BLOCK / 2));
    // Sign on the district's block nearest its centroid, so signs spread out on large sites.
    const own = blocksOf.get(d.id) ?? [];
    const first = own.length
      ? own.reduce((best, blk) =>
          Math.hypot(blk[0] * PITCH - cx, blk[1] * PITCH - cz) <
          Math.hypot(best[0] * PITCH - cx, best[1] * PITCH - cz)
            ? blk
            : best,
        )
      : [0, 0];
    return {
      id: d.id,
      name: d.name,
      description: d.description,
      colorKey: d.colorKey,
      center: [round(cx), round(cz)],
      radius: round(radius),
      labelPosition: [first[0] * PITCH, 2.5, first[1] * PITCH + PITCH / 2],
      buildingIds: d.pageIds.map((id) => `b:${id}`),
      isFallback: d.isFallback,
    };
  });

  const lamps = [];
  for (const st of streets) {
    const horizontal = st.start[1] === st.end[1];
    const len = horizontal ? st.end[0] - st.start[0] : st.end[1] - st.start[1];
    for (let t = PITCH / 4; t < len; t += PITCH / 2) {
      const side = Math.round(t / (PITCH / 2)) % 2 ? 1 : -1;
      const off = (STREET / 2 + 0.35) * side;
      lamps.push(
        horizontal
          ? [round(st.start[0] + t), round(st.start[1] + off)]
          : [round(st.start[0] + off), round(st.start[1] + t)],
      );
    }
  }

  const maxY = Math.max(...buildings.map((b) => b.size[1]));
  const bx1 = outskirtsInfo ? outskirtsInfo.bounds[2] : x1;
  const bz0 = outskirtsInfo ? Math.min(z0, outskirtsInfo.bounds[1]) : z0;
  const bz1 = outskirtsInfo ? Math.max(z1, outskirtsInfo.bounds[3]) : z1;
  const distances = buildings.map((b) => Math.hypot(b.position[0], b.position[2])).sort((a, b) => a - b);
  const radius = Math.max(PITCH * 1.5, distances[Math.floor(distances.length * 0.85)] ?? 0) + BLOCK;

  return {
    id: `world:${graph.siteId}:metropolis:${seed}`,
    siteId: graph.siteId,
    source: graph.source,
    layout: "metropolis",
    seed,
    rootBuildingId: `b:${graph.rootPageId}`,
    buildings,
    roads,
    districts: worldDistricts,
    streets,
    plaza: null,
    parks: parks.map(([i, j]) => ({ center: [i * PITCH, j * PITCH], size: BLOCK })),
    lamps,
    outskirts: outskirtsInfo,
    bounds: { min: [x0, 0, bz0], max: [bx1, maxY, bz1], radius },
    engineVersion,
    hiddenEdgeCount,
  };
}

function densify(points) {
  const out = [];
  points.forEach((p, i) => {
    if (i > 0) {
      const q = points[i - 1];
      const n = Math.floor(Math.hypot(p[0] - q[0], p[1] - q[1]) / 1.6);
      for (let s = 1; s <= n; s++)
        out.push([
          round(q[0] + ((p[0] - q[0]) * s) / (n + 1)),
          0.09,
          round(q[1] + ((p[1] - q[1]) * s) / (n + 1)),
        ]);
    }
    out.push([round(p[0]), 0.09, round(p[1])]);
  });
  return out;
}

const round = (v) => Math.round(v * 1000) / 1000;
