/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { syntheticSnapshot } from "@/features/world/testing/synthetic-site.js";

import { generateWorld } from "./generate-world.js";
import { createRng, hashString } from "./random.js";

const ORGANIC = { layout: "organic" };

function footprintsOverlap(world) {
  const items = world.buildings.map((b) => ({
    x: b.position[0],
    z: b.position[2],
    r: Math.hypot(b.size[0], b.size[2]) / 2,
  }));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r - 1e-6) return [i, j];
    }
  }
  return null;
}

describe("random", () => {
  it("is deterministic per seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(hashString("siteworld")).toBe(hashString("siteworld"));
  });
});

describe("generateWorld — organic layout", () => {
  const graph = buildWebsiteGraph(syntheticSnapshot(50));

  it("is deterministic for the same graph and seed", () => {
    expect(generateWorld(graph, ORGANIC)).toEqual(generateWorld(graph, ORGANIC));
  });

  it("changes layout with the seed", () => {
    const a = generateWorld(graph, { ...ORGANIC, seed: 1 });
    const b = generateWorld(graph, { ...ORGANIC, seed: 2 });
    expect(a.buildings.map((x) => x.position)).not.toEqual(b.buildings.map((x) => x.position));
  });

  it("puts the root building at the center", () => {
    const world = generateWorld(graph, ORGANIC);
    const root = world.buildings.find((b) => b.id === world.rootBuildingId);
    expect(root.position).toEqual([0, 0, 0]);
    expect(root.archetype).toBe("landmark");
  });

  it("creates one building per page with bounded sizes and no overlaps", () => {
    const world = generateWorld(graph, ORGANIC);
    expect(world.buildings).toHaveLength(graph.nodes.length);
    for (const b of world.buildings) {
      expect(b.size[1]).toBeGreaterThan(0.5);
      expect(b.size[1]).toBeLessThan(25);
      expect(b.size[0]).toBeLessThan(5);
    }
    expect(footprintsOverlap(world)).toBeNull();
  });

  it("keeps districts apart", () => {
    const world = generateWorld(graph, ORGANIC);
    for (let i = 0; i < world.districts.length; i++) {
      for (let j = i + 1; j < world.districts.length; j++) {
        const a = world.districts[i];
        const b = world.districts[j];
        const dist = Math.hypot(a.center[0] - b.center[0], a.center[1] - b.center[1]);
        expect(dist).toBeGreaterThanOrEqual(a.radius + b.radius - 1e-6);
      }
    }
  });

  it("never draws the same connection twice", () => {
    const world = generateWorld(graph, ORGANIC);
    const pairs = world.roads.map((r) => [r.fromBuildingId, r.toBuildingId].sort().join("|"));
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it.each([50, 500, 5000])(
    "handles a %i-page site",
    (size) => {
      const started = performance.now();
      const g = buildWebsiteGraph(syntheticSnapshot(size, { seed: size }));
      const world = generateWorld(g, ORGANIC);
      const elapsed = performance.now() - started;
      expect(world.buildings).toHaveLength(g.nodes.length);
      expect(footprintsOverlap(world)).toBeNull();
      // Generous budget so CI noise doesn't flake; actual timings are reported.
      expect(elapsed).toBeLessThan(15000);
      console.info(`[engine] ${size} pages → ${world.roads.length} roads in ${elapsed.toFixed(0)} ms`);
    },
    30000,
  );

  it("rejects layouts that aren't implemented instead of faking them", () => {
    expect(() => generateWorld(graph, { layout: "grid" })).toThrow(/not implemented/);
  });
});
