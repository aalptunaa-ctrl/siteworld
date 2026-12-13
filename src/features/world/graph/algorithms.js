/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Graph algorithms over plain adjacency lists. Pure functions: no DOM, no
 * Three.js, safe to run in a Web Worker.
 *
 * Adjacency is `Map<string, string[]>` (node id → unique target ids).
 */

/**
 * Breadth-first search from `rootId`.
 * @param {string[]} nodeIds
 * @param {Map<string, string[]>} out
 * @param {string} rootId
 * @returns {{ depth: Map<string, number | null>, parent: Map<string, string | null> }}
 *   depth is null for nodes the root cannot reach.
 */
export function bfs(nodeIds, out, rootId) {
  const depth = new Map(nodeIds.map((id) => [id, null]));
  const parent = new Map(nodeIds.map((id) => [id, null]));
  if (!depth.has(rootId)) return { depth, parent };

  depth.set(rootId, 0);
  const queue = [rootId];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const next = depth.get(current) + 1;
    for (const target of out.get(current) ?? []) {
      if (depth.get(target) === null) {
        depth.set(target, next);
        parent.set(target, current);
        queue.push(target);
      }
    }
  }
  return { depth, parent };
}

/**
 * (Weighted) PageRank by power iteration. Dangling nodes (no outgoing links)
 * spread their rank uniformly, so the result always sums to 1.
 *
 * `weights`, when given, holds one weight per entry of each `out` list; a
 * page passes rank to its targets in proportion to those weights.
 *
 * @param {string[]} nodeIds
 * @param {Map<string, string[]>} out
 * @param {{ damping?: number, iterations?: number, tolerance?: number, weights?: Map<string, number[]> }} [options]
 * @returns {Map<string, number>}
 */
export function pageRank(nodeIds, out, { damping = 0.85, iterations = 60, tolerance = 1e-10, weights } = {}) {
  const n = nodeIds.length;
  const rank = new Map();
  if (n === 0) return rank;

  const index = new Map(nodeIds.map((id, i) => [id, i]));
  const outIdx = [];
  const outShare = [];
  for (const id of nodeIds) {
    const targets = out.get(id) ?? [];
    const w = weights?.get(id);
    const idx = [];
    const share = [];
    targets.forEach((t, k) => {
      const ti = index.get(t);
      if (ti === undefined) return;
      idx.push(ti);
      share.push(w ? w[k] : 1);
    });
    const total = share.reduce((sum, v) => sum + v, 0);
    outIdx.push(idx);
    outShare.push(share.map((v) => (total > 0 ? v / total : 0)));
  }
  let current = new Float64Array(n).fill(1 / n);

  for (let iter = 0; iter < iterations; iter++) {
    const next = new Float64Array(n).fill((1 - damping) / n);
    let dangling = 0;
    for (let i = 0; i < n; i++) {
      const targets = outIdx[i];
      if (targets.length === 0) {
        dangling += current[i];
      } else {
        const mass = damping * current[i];
        const shares = outShare[i];
        for (let k = 0; k < targets.length; k++) next[targets[k]] += mass * shares[k];
      }
    }
    const danglingShare = (damping * dangling) / n;
    let delta = 0;
    for (let i = 0; i < n; i++) {
      next[i] += danglingShare;
      delta += Math.abs(next[i] - current[i]);
    }
    current = next;
    if (delta < tolerance) break;
  }

  nodeIds.forEach((id, i) => rank.set(id, current[i]));
  return rank;
}

/**
 * Weakly connected components (link direction ignored).
 * @param {string[]} nodeIds
 * @param {Map<string, string[]>} out
 * @returns {string[][]} Components, largest first; ids inside each in input order.
 */
export function connectedComponents(nodeIds, out) {
  const undirected = new Map(nodeIds.map((id) => [id, new Set()]));
  for (const [source, targets] of out) {
    for (const target of targets) {
      undirected.get(source)?.add(target);
      undirected.get(target)?.add(source);
    }
  }

  const seen = new Set();
  const components = [];
  for (const start of nodeIds) {
    if (seen.has(start)) continue;
    const component = [];
    const stack = [start];
    seen.add(start);
    while (stack.length > 0) {
      const id = stack.pop();
      component.push(id);
      for (const neighbor of undirected.get(id) ?? []) {
        if (!seen.has(neighbor)) {
          seen.add(neighbor);
          stack.push(neighbor);
        }
      }
    }
    const order = new Map(nodeIds.map((id, i) => [id, i]));
    component.sort((a, b) => order.get(a) - order.get(b));
    components.push(component);
  }
  return components.sort((a, b) => b.length - a.length);
}

/**
 * Pages no other page links to (self-links don't count). The root is never
 * an orphan — it is the entry point.
 */
export function findOrphans(nodeIds, out, rootId) {
  const linked = new Set();
  for (const [source, targets] of out) {
    for (const target of targets) if (target !== source) linked.add(target);
  }
  return nodeIds.filter((id) => id !== rootId && !linked.has(id));
}
