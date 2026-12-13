/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { getDemoWorld } from "@/features/demo";
import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { generateWorld } from "@/features/world/engine/generate-world.js";
import { AppError } from "@/lib/errors.js";

import { isScanWorldId, scanApi } from "./scan-api.js";

/**
 * Contract between the world screens and wherever website data comes from.
 *
 *   loadWorld(worldId) → { source, meta, graph, world }
 *
 * The demo implementation below reads local fixtures (`source: "demo"`).
 * The scan implementation (crawler phase) will read the same shape from the
 * API (`source: "scan"`), so the 3D code never changes when real data arrives.
 */
export function createDemoWorldDataSource() {
  return {
    source: "demo",
    async loadWorld(worldId, { layout = "metropolis" } = {}) {
      const entry = getDemoWorld(worldId);
      if (!entry) throw new AppError("not_found", "This demo world doesn't exist.", { status: 404 });
      const snapshot = await entry.load();
      const graph = buildWebsiteGraph(snapshot);
      const world = generateWorld(graph, { layout });
      return {
        source: snapshot.source,
        meta: {
          id: entry.id,
          name: snapshot.name,
          hostname: entry.hostname,
          description: snapshot.description,
          capturedAt: snapshot.capturedAt,
          rootUrl: snapshot.rootUrl,
        },
        graph,
        world,
      };
    },
  };
}

export const demoWorldDataSource = createDemoWorldDataSource();

/**
 * Real scans: the snapshot comes from the API (`source: "scan"`) and goes
 * through the same graph and world engines as the demo.
 */
export function createScanWorldDataSource(api = scanApi) {
  return {
    source: "scan",
    async loadWorld(scanId, { layout = "metropolis" } = {}) {
      const [scan, snapshot] = await Promise.all([api.get(scanId), api.snapshot(scanId)]);
      const graph = buildWebsiteGraph(snapshot);
      const world = generateWorld(graph, { layout });
      return {
        source: "scan",
        meta: {
          id: scan.id,
          name: scan.host,
          hostname: new URL(snapshot.rootUrl).hostname,
          description: snapshot.description,
          capturedAt: snapshot.capturedAt,
          rootUrl: snapshot.rootUrl,
          scanStatus: scan.status,
        },
        graph,
        world,
      };
    },
  };
}

export const scanWorldDataSource = createScanWorldDataSource();

/** Pick the data source for a world id: demo fixture or real scan. */
export function dataSourceFor(worldId) {
  return isScanWorldId(worldId) ? scanWorldDataSource : demoWorldDataSource;
}
