/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { haldenOutdoor } from "@/features/demo/fixtures/halden-outdoor.js";
import { quillDocs } from "@/features/demo/fixtures/quill-docs.js";
import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { syntheticSnapshot } from "@/features/world/testing/synthetic-site.js";

import {
  buildInfrastructure,
  chunkBuildings,
  findHubs,
  findOpportunities,
  linkPulses,
  responseBand,
  trafficFlows,
} from "./city-intel.js";
import { generateWorld } from "./generate-world.js";

const halden = buildWebsiteGraph(haldenOutdoor);
const haldenWorld = generateWorld(halden, { layout: "metropolis" });

describe("hubs and opportunities", () => {
  it("hubs are the most linked-to pages, at least 3 inbound links", () => {
    const hubs = findHubs(halden);
    expect(hubs.length).toBeGreaterThan(0);
    expect(hubs.every((h) => h.inDegree >= 3)).toBe(true);
    const sorted = [...hubs].sort((a, b) => b.inDegree - a.inDegree);
    expect(hubs).toEqual(sorted);
  });

  it("opportunities rank fixable findings by severity × importance and skip broken pages", () => {
    const node = (id, importance, issues, statusCode = 200) => ({ id, importance, issues, statusCode });
    const issue = (ruleId, severity, needsReview = false) => ({
      ruleId,
      severity,
      needsReview,
      title: ruleId,
    });
    const graph = {
      nodes: [
        node("important", 0.9, [issue("a", "serious")]),
        node("minor-page", 0.1, [issue("a", "serious")]),
        node("review-only", 0.9, [issue("b", "critical", true)]),
        node("broken", 1, [issue("c", "critical")], 404),
        node("clean", 0.5, [issue("d", "minor")]),
      ],
    };
    const ops = findOpportunities(graph, { share: 1 });
    expect(ops.map((o) => o.pageId)).toEqual(["important", "minor-page"]);
    expect(ops[0]).toMatchObject({ rank: 1, crane: true, fixes: 1 });
  });
});

describe("infrastructure (underground)", () => {
  it("depth follows HTML size, colour follows measured response time, gaps stay unknown", () => {
    expect(responseBand(120)).toBe("good");
    expect(responseBand(700)).toBe("fair");
    expect(responseBand(2400)).toBe("poor");
    expect(responseBand(null)).toBe("unknown");

    const world = {
      rootBuildingId: "b:a",
      buildings: ["a", "b", "c"].map((id, i) => ({
        id: `b:${id}`,
        pageId: id,
        position: [i * 10, 0, 0],
        size: [4, 10, 4],
      })),
    };
    const ms = (v) => ({ status: "measured", value: v });
    const graph = {
      nodes: [
        { id: "a", contentLength: 8_000, statusCode: 200, metrics: { responseTimeMs: ms(200) } },
        { id: "b", contentLength: 400_000, statusCode: 200, metrics: { responseTimeMs: ms(1500) } },
        {
          id: "c",
          contentLength: null,
          statusCode: null,
          metrics: { responseTimeMs: { status: "unavailable" } },
        },
      ],
      technologies: [
        { name: "Nginx", category: "web-server", confidence: 1 },
        { name: "Google Tag Manager", category: "tag-manager", confidence: 0.9 },
      ],
    };
    const infra = buildInfrastructure(world, graph);
    const [a, b, c] = infra.piles;
    expect(b.depth).toBeGreaterThan(a.depth);
    expect([a.band, b.band, c.band]).toEqual(["good", "poor", "failed"]);
    expect(infra.measured).toBe(2);
    expect(infra.core.stack.map((t) => t.name)).toEqual(["Nginx"]); // only infrastructure categories
    expect(infra.core.position[1]).toBeLessThan(-Math.max(a.depth, b.depth));
  });
});

describe("flows", () => {
  it("never invents traffic: no analytics source → no flows", () => {
    expect(trafficFlows(haldenWorld, null)).toEqual([]);
    expect(trafficFlows(haldenWorld, { transitions: [] })).toEqual([]);
    expect(haldenWorld.hasTraffic).toBe(false);
  });

  it("maps measured transitions onto roads with their direction", () => {
    const road = haldenWorld.roads[0];
    const from = road.fromBuildingId.slice(2);
    const to = road.toBuildingId.slice(2);
    const flows = trafficFlows(haldenWorld, {
      transitions: [
        { from, to, count: 100 },
        { from: to, to: from, count: 10 },
        { from: "nope", to, count: 5 },
      ],
    });
    expect(flows.map((f) => [f.roadIndex, f.forward, f.count])).toEqual([
      [0, true, 100],
      [0, false, 10],
    ]);
    expect(flows[0].rate).toBe(1);
    expect(flows[1].rate).toBeLessThan(1);
  });

  it("link pulses follow every drawn road and say so", () => {
    const pulses = linkPulses(haldenWorld);
    expect(pulses).toHaveLength(haldenWorld.roads.length);
  });
});

describe("chunks for rendering", () => {
  it("covers every building exactly once, landmark chunk first", () => {
    const graph = buildWebsiteGraph(syntheticSnapshot(1200, { seed: 3 }));
    const world = generateWorld(graph, { layout: "metropolis" });
    const chunks = chunkBuildings(world);
    expect(chunks.length).toBeGreaterThan(4);
    const all = chunks.flatMap((c) => c.indices).sort((a, b) => a - b);
    expect(all).toEqual(world.buildings.map((_, i) => i));
    const rootIndex = world.buildings.findIndex((b) => b.id === world.rootBuildingId);
    expect(chunks[0].indices).toContain(rootIndex);
    expect(chunkBuildings(generateWorld(buildWebsiteGraph(quillDocs)))).toHaveLength(1);
  });
});

describe("metropolis: outskirts, bridges and boulevards", () => {
  it("puts pages nothing links to on the island, across the canal", () => {
    const island = halden.nodes.filter((n) => n.id !== halden.rootPageId && (n.isOrphan || n.depth === null));
    expect(island.length).toBeGreaterThan(0);
    const { outskirts } = haldenWorld;
    expect(outskirts.pageIds.sort()).toEqual(island.map((n) => n.id).sort());
    for (const id of outskirts.pageIds) {
      const b = haldenWorld.buildings.find((x) => x.pageId === id);
      expect(b.position[0]).toBeGreaterThan(outskirts.canal.x1);
    }
    // Mainland buildings stay west of the canal.
    for (const b of haldenWorld.buildings.filter((x) => !outskirts.pageIds.includes(x.pageId)))
      expect(b.position[0]).toBeLessThan(outskirts.canal.x0);
  });

  it("builds a bridge only when island pages link into the city, and counts both ways", () => {
    const { outskirts } = haldenWorld;
    const out = halden.edges.filter(
      (e) => outskirts.pageIds.includes(e.sourcePageId) && !outskirts.pageIds.includes(e.targetPageId),
    ).length;
    expect(outskirts.linksOut).toBe(out);
    expect(outskirts.linksIn).toBe(0);
    expect(outskirts.bridges).toHaveLength(out > 0 ? 1 : 0);
    const [bridge] = outskirts.bridges;
    expect(bridge.start[0]).toBeLessThan(outskirts.canal.x0);
    expect(bridge.end[0]).toBeGreaterThan(outskirts.canal.x1);
  });

  it("turns the streets navigation links use most into boulevards", () => {
    const boulevards = haldenWorld.streets.filter((s) => s.kind === "boulevard");
    expect(boulevards.length).toBeGreaterThan(0);
    const maxLoad = Math.max(...haldenWorld.streets.map((s) => s.navLinks));
    expect(boulevards.some((s) => s.navLinks === maxLoad)).toBe(true);
    expect(haldenWorld.streets.filter((s) => s.kind !== "boulevard").every((s) => s.navLinks < maxLoad)).toBe(
      true,
    );
  });

  it("a site with no orphans has no island", () => {
    expect(generateWorld(buildWebsiteGraph(quillDocs), { layout: "metropolis" }).outskirts).toBeNull();
  });
});
