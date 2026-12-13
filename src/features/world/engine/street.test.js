/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { haldenOutdoor } from "@/features/demo/fixtures/halden-outdoor.js";
import { quillDocs } from "@/features/demo/fixtures/quill-docs.js";
import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { syntheticSnapshot } from "@/features/world/testing/synthetic-site.js";

import { generateWorld } from "./generate-world.js";
import { distanceToSegment, polygonsOverlap, pushOutOfRect, rectCorners } from "./geometry.js";

const footprint = (b) =>
  rectCorners(b.position[0], b.position[2], b.size[0], b.front * 2 - 0.01, b.rotationY);

function overlaps(world) {
  const polys = world.buildings.map(footprint);
  const hits = [];
  for (let i = 0; i < polys.length; i++) {
    for (let j = i + 1; j < polys.length; j++) {
      if (polygonsOverlap(polys[i], polys[j]))
        hits.push([world.buildings[i].pageId, world.buildings[j].pageId]);
    }
  }
  return hits;
}

const worlds = [haldenOutdoor, quillDocs].map((s) => {
  const graph = buildWebsiteGraph(s);
  return { name: s.name, graph, world: generateWorld(graph, { layout: "street" }) };
});

describe("street layout", () => {
  it.each(worlds)("$name: is deterministic and puts the town hall at the plaza", ({ graph, world }) => {
    expect(world.layout).toBe("street");
    expect(generateWorld(graph, { layout: "street" })).toEqual(world);
    const root = world.buildings.find((b) => b.id === world.rootBuildingId);
    expect(root.position).toEqual([0, 0, 0]);
    expect(root.archetype).toBe("town-hall");
  });

  it.each(worlds)("$name: no two houses overlap", ({ world }) => {
    expect(overlaps(world)).toEqual([]);
  });

  it.each(worlds)("$name: every house's door opens onto its street", ({ world }) => {
    const streets = new Map(world.streets.map((s) => [s.id, s]));
    for (const b of world.buildings) {
      const [x, , z] = b.door.position;
      if (b.streetId === "plaza") {
        expect(Math.hypot(x, z), b.pageId).toBeLessThanOrEqual(world.plaza.radius + 2.5);
        continue;
      }
      const s = streets.get(b.streetId);
      const d = distanceToSegment(x, z, s.start[0], s.start[1], s.end[0], s.end[1]);
      expect(d, b.pageId).toBeLessThan(s.width / 2 + 2.5);
      // The door faces the street: stepping out moves closer to the centerline.
      const [sx, , sz] = [b.door.step[0], 0, b.door.step[1]];
      expect(distanceToSegment(sx, sz, s.start[0], s.start[1], s.end[0], s.end[1])).toBeLessThan(d);
    }
  });

  it("every side street hangs off an avenue, every avenue off the plaza", () => {
    for (const { world } of worlds) {
      const ids = new Set(world.streets.map((s) => s.id));
      for (const s of world.streets) {
        if (s.kind === "avenue") expect(s.parentStreetId).toBe("plaza");
        else expect(ids.has(s.parentStreetId)).toBe(true);
      }
    }
  });

  it("routes navigation links along streets from door to door", () => {
    const { world } = worlds[0];
    const byId = new Map(world.buildings.map((b) => [b.id, b]));
    for (const road of world.roads.filter((r) => r.kind === "street")) {
      const from = byId.get(road.fromBuildingId).door.step;
      const to = byId.get(road.toBuildingId).door.step;
      expect(Math.hypot(road.path[0][0] - from[0], road.path[0][2] - from[1])).toBeLessThan(0.01);
      expect(Math.hypot(road.path.at(-1)[0] - to[0], road.path.at(-1)[2] - to[1])).toBeLessThan(0.01);
    }
  });

  it.each([50, 500])(
    "lays out a %i-page site without overlaps",
    (size) => {
      const world = generateWorld(buildWebsiteGraph(syntheticSnapshot(size, { seed: size })), {
        layout: "street",
      });
      expect(world.buildings).toHaveLength(size);
      expect(overlaps(world)).toEqual([]);
    },
    30000,
  );
});

describe("pushOutOfRect", () => {
  const rect = { x: 0, z: 0, w: 2, d: 2, rotationY: 0 };
  it("leaves distant points alone and pushes touching ones out", () => {
    expect(pushOutOfRect(5, 0, 0.3, rect)).toBeNull();
    const [x] = pushOutOfRect(1.1, 0, 0.3, rect);
    expect(x).toBeCloseTo(1.3, 5);
    const inside = pushOutOfRect(0.9, 0, 0.3, rect);
    expect(inside[0]).toBeCloseTo(1.3, 5);
  });
});
