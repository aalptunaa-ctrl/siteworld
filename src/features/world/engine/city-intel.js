/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * City intelligence: data-driven overlays on top of any generated world.
 * Every output is derived from the graph (crawler + analysis data); nothing
 * is invented. Pure and Three.js-free, so it is unit-tested and shared by
 * the 3D scene, the minimap and the HUD.
 *
 * - hubs:           pages many other pages link to (transit hubs)
 * - opportunities:  important pages with fixable serious findings (construction sites)
 * - infrastructure: the underground layer — HTML weight and server response per page
 * - flows:          animated link pulses (link direction) or, only when an analytics
 *                   source is connected, measured traffic. Never simulated.
 */

const SEVERITY_POINTS = { critical: 4, serious: 2, moderate: 1, minor: 0 };

/** Pages with many incoming internal links — the city's transit hubs. */
export function findHubs(graph, { max = 12 } = {}) {
  const degrees = graph.nodes.map((n) => n.inDegree).sort((a, b) => a - b);
  const p90 = degrees[Math.floor((degrees.length - 1) * 0.9)] ?? 0;
  const threshold = Math.max(3, p90);
  return graph.nodes
    .filter((n) => n.inDegree >= threshold)
    .sort((a, b) => b.inDegree - a.inDegree || a.id.localeCompare(b.id))
    .slice(0, max)
    .map((n) => ({ pageId: n.id, inDegree: n.inDegree, outDegree: n.outDegree }));
}

/**
 * Improvement opportunities: reachable pages with fixable findings, ranked
 * by severity × page importance (fixing an important page helps more).
 * Broken pages are excluded — they are already construction sites.
 * Manual-review items never count.
 */
export function findOpportunities(graph, { share = 0.12, max = 40 } = {}) {
  const ranked = [];
  for (const node of graph.nodes) {
    if (node.statusCode === null || node.statusCode >= 400) continue;
    const worst = new Map();
    for (const issue of node.issues) {
      if (issue.needsReview) continue;
      const points = SEVERITY_POINTS[issue.severity] ?? 0;
      if (points > (worst.get(issue.ruleId)?.points ?? 0)) worst.set(issue.ruleId, { points, issue });
    }
    const points = [...worst.values()].reduce((s, w) => s + w.points, 0);
    if (points === 0) continue;
    ranked.push({
      pageId: node.id,
      score: Math.round(points * (0.35 + node.importance) * 100) / 100,
      fixes: worst.size,
      top: [...worst.values()]
        .sort((a, b) => b.points - a.points)
        .slice(0, 3)
        .map((w) => ({ ruleId: w.issue.ruleId, title: w.issue.title, severity: w.issue.severity })),
    });
  }
  ranked.sort((a, b) => b.score - a.score || a.pageId.localeCompare(b.pageId));
  const limit = Math.min(max, Math.max(1, Math.ceil(graph.nodes.length * share)));
  return ranked.slice(0, limit).map((o, i) => ({ ...o, rank: i + 1, crane: i < 5 }));
}

export const RESPONSE_BANDS = { good: 400, fair: 1000 };

export function responseBand(ms) {
  if (ms === null || ms === undefined) return "unknown";
  if (ms < RESPONSE_BANDS.good) return "good";
  if (ms < RESPONSE_BANDS.fair) return "fair";
  return "poor";
}

const INFRA_CATEGORIES = new Set([
  "web-server",
  "cdn",
  "hosting",
  "language",
  "framework",
  "cms",
  "ecommerce",
]);

/**
 * Underground layer. Each building gets a foundation pile whose depth is the
 * HTML transfer size and whose color is the measured server response time;
 * a service line runs from each pile to the origin core under the landmark,
 * which lists the detected server stack. Unmeasured pages stay grey.
 */
export function buildInfrastructure(world, graph) {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const root = world.buildings.find((b) => b.id === world.rootBuildingId) ?? world.buildings[0];
  let deepest = 0;
  const piles = world.buildings.map((b) => {
    const node = nodeById.get(b.pageId);
    const bytes = node?.contentLength ?? null;
    const depth = bytes === null ? 1.2 : clamp(2 + 2.6 * Math.log2(1 + bytes / 1024 / 8), 2, 22);
    deepest = Math.max(deepest, depth);
    const failed = node?.statusCode === null || (node?.statusCode ?? 0) >= 400;
    const ms = node?.metrics?.responseTimeMs;
    const measured = ms && ms.status === "measured" ? ms.value : null;
    return {
      buildingId: b.id,
      position: [b.position[0], b.position[2]],
      width: Math.max(0.6, Math.min(b.size[0], b.size[2]) * 0.35),
      depth: round(depth),
      bytes,
      responseMs: measured,
      band: failed ? "failed" : responseBand(measured),
    };
  });
  const coreDepth = round(deepest + 6);
  const stack = (graph.technologies ?? [])
    .filter((t) => INFRA_CATEGORIES.has(t.category))
    .slice(0, 6)
    .map((t) => ({
      name: t.name,
      version: t.version ?? null,
      category: t.category,
      confidence: t.confidence,
    }));
  return {
    core: { position: [root.position[0], -coreDepth, root.position[2]], stack },
    piles,
    measured: piles.filter((p) => p.responseMs !== null).length,
  };
}

/**
 * Link pulses: one packet stream per drawn road, in the link's direction.
 * They show where links go — not how many people follow them.
 */
export function linkPulses(world) {
  return world.roads.map((road, roadIndex) => ({
    roadIndex,
    forward: true,
    both: road.bidirectional,
    rate: road.kind === "street" ? 1 : 0.6,
    broken: road.isBroken,
  }));
}

/**
 * Measured traffic on roads, from a connected analytics source:
 * `traffic.transitions = [{ from: pageId, to: pageId, count }]`. Returns []
 * when there is no source — callers must show "no traffic data", never a
 * placeholder.
 */
export function trafficFlows(world, traffic) {
  if (!traffic?.transitions?.length) return [];
  const byPair = new Map();
  world.roads.forEach((road, i) => {
    byPair.set(`${road.fromBuildingId}>${road.toBuildingId}`, { i, forward: true });
    byPair.set(`${road.toBuildingId}>${road.fromBuildingId}`, { i, forward: false });
  });
  const max = Math.max(...traffic.transitions.map((t) => t.count), 1);
  const flows = [];
  for (const t of traffic.transitions) {
    const hit = byPair.get(`b:${t.from}>b:${t.to}`);
    if (!hit || t.count <= 0) continue;
    flows.push({
      roadIndex: hit.i,
      forward: hit.forward,
      both: false,
      count: t.count,
      rate: round(0.15 + (0.85 * Math.log1p(t.count)) / Math.log1p(max)),
      broken: false,
    });
  }
  return flows;
}

/**
 * Spatial chunks for rendering: buildings grouped into grid cells so each
 * chunk is frustum-culled and raycast on its own, ordered from the landmark
 * outward for progressive loading. Small worlds are a single chunk.
 */
export function chunkBuildings(world, { perChunk = 120 } = {}) {
  const n = world.buildings.length;
  const all = world.buildings.map((_, i) => i);
  const root = world.buildings.find((b) => b.id === world.rootBuildingId)?.position ?? [0, 0, 0];
  if (n <= perChunk * 1.5) return [{ id: "c0", indices: all, center: [root[0], root[2]] }];
  const [x0, , z0] = world.bounds.min;
  const [x1, , z1] = world.bounds.max;
  const area = Math.max(1, (x1 - x0) * (z1 - z0));
  const cell = Math.sqrt(area / (n / perChunk));
  const cells = new Map();
  world.buildings.forEach((b, i) => {
    const key = `${Math.floor((b.position[0] - x0) / cell)}:${Math.floor((b.position[2] - z0) / cell)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  });
  return [...cells.entries()]
    .map(([key, indices]) => {
      const cx = indices.reduce((s, i) => s + world.buildings[i].position[0], 0) / indices.length;
      const cz = indices.reduce((s, i) => s + world.buildings[i].position[2], 0) / indices.length;
      return { id: `c${key}`, indices, center: [round(cx), round(cz)] };
    })
    .sort(
      (a, b) =>
        Math.hypot(a.center[0] - root[0], a.center[1] - root[2]) -
          Math.hypot(b.center[0] - root[0], b.center[1] - root[2]) || a.id.localeCompare(b.id),
    );
}

/** Attach the overlays every layout shares. */
export function withCityIntel(world, graph) {
  const buildingByPage = new Map(world.buildings.map((b) => [b.pageId, b]));
  const hubs = findHubs(graph)
    .map((h) => {
      const b = buildingByPage.get(h.pageId);
      return b ? { ...h, buildingId: b.id, position: b.door?.step ?? [b.position[0], b.position[2]] } : null;
    })
    .filter(Boolean);
  return {
    ...world,
    hubs,
    opportunities: findOpportunities(graph).map((o) => ({
      ...o,
      buildingId: buildingByPage.get(o.pageId)?.id,
    })),
    infrastructure: buildInfrastructure(world, graph),
    hasTraffic: Boolean(graph.traffic?.transitions?.length),
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v) => Math.round(v * 1000) / 1000;
