/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { haldenOutdoor } from "@/features/demo/fixtures/halden-outdoor.js";
import { quillDocs } from "@/features/demo/fixtures/quill-docs.js";
import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { syntheticSnapshot } from "@/features/world/testing/synthetic-site.js";

import { generateWorld } from "./generate-world.js";
import { distanceToSegment, polygonsOverlap, rectCorners } from "./geometry.js";

const footprint = (b) =>
  rectCorners(b.position[0], b.position[2], b.size[0] + 0.01, b.front * 2 - 0.01, b.rotationY);
function overlaps(world) {
  const polys = world.buildings.map(footprint);
  const hits = [];
  for (let i = 0; i < polys.length; i++)
    for (let j = i + 1; j < polys.length; j++)
      if (polygonsOverlap(polys[i], polys[j]))
        hits.push([world.buildings[i].pageId, world.buildings[j].pageId]);
  return hits;
}

describe("metropolis layout", () => {
  const cases = [haldenOutdoor, quillDocs, syntheticSnapshot(500, { seed: 7 })].map((s) => {
    const graph = buildWebsiteGraph(s);
    return { name: s.name, graph, world: generateWorld(graph, { layout: "metropolis" }) };
  });

  it.each(cases)(
    "$name: deterministic, one tower per page, homepage tallest at the center",
    ({ graph, world }) => {
      expect(generateWorld(graph, { layout: "metropolis" })).toEqual(world);
      expect(world.buildings).toHaveLength(graph.nodes.length);
      const root = world.buildings.find((b) => b.id === world.rootBuildingId);
      expect(Math.hypot(root.position[0], root.position[2])).toBeLessThan(8);
      expect(root.size[1]).toBe(Math.max(...world.buildings.map((b) => b.size[1])));
    },
  );

  it.each(cases)("$name: no towers overlap", ({ world }) => {
    expect(overlaps(world)).toEqual([]);
  });

  it.each(cases)("$name: every door opens onto a street of the grid", ({ world }) => {
    for (const b of world.buildings) {
      const [x, z] = b.door.step;
      const nearest = Math.min(
        ...world.streets.map(
          (s) => distanceToSegment(x, z, s.start[0], s.start[1], s.end[0], s.end[1]) - s.width / 2,
        ),
      );
      expect(nearest, b.pageId).toBeLessThan(1.5);
    }
  });

  it("routes navigation links along the grid from door to door", () => {
    const { world } = cases[0];
    const byId = new Map(world.buildings.map((b) => [b.id, b]));
    for (const road of world.roads.filter((r) => r.kind === "street")) {
      const a = byId.get(road.fromBuildingId).door.step;
      expect(Math.hypot(road.path[0][0] - a[0], road.path[0][2] - a[1])).toBeLessThan(0.01);
      // Grid routes only move along x or z between samples.
      for (let i = 1; i < road.path.length; i++) {
        const dx = Math.abs(road.path[i][0] - road.path[i - 1][0]);
        const dz = Math.abs(road.path[i][2] - road.path[i - 1][2]);
        expect(Math.min(dx, dz)).toBeLessThan(0.01);
      }
    }
  });
});
