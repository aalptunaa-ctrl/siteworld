/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { createContext, useContext, useMemo } from "react";

import { indexGraph } from "@/features/world/graph/build-graph.js";

import { pagesWithBrokenLinks } from "./filters.js";

const WorldDataContext = createContext(null);

/**
 * Provides one loaded world — meta, graph, generated layout and lookup
 * tables — to the scene and the HUD. The value is computed once per world.
 */
export function WorldDataProvider({ data, lookup, children }) {
  // `lookup` re-provides an existing value (e.g. across the R3F reconciler boundary).
  const value = useMemo(() => lookup ?? createWorldLookup(data), [data, lookup]);
  return <WorldDataContext.Provider value={value}>{children}</WorldDataContext.Provider>;
}

/** The world data when inside a provider, otherwise null. */
export function useOptionalWorldData() {
  return useContext(WorldDataContext);
}

export function useWorldData() {
  const value = useContext(WorldDataContext);
  if (!value) throw new Error("useWorldData must be used inside <WorldDataProvider>.");
  return value;
}

/** Lookup tables shared by every world component. Pure; exported for tests. */
export function createWorldLookup({ meta, source, graph, world }) {
  const graphIndex = indexGraph(graph);
  const buildingById = new Map(world.buildings.map((b) => [b.id, b]));
  const buildingIndex = new Map(world.buildings.map((b, i) => [b.id, i]));
  const districtById = new Map(world.districts.map((d) => [d.id, d]));
  const roadsByBuilding = new Map(world.buildings.map((b) => [b.id, []]));
  world.roads.forEach((road, i) => {
    roadsByBuilding.get(road.fromBuildingId)?.push(i);
    roadsByBuilding.get(road.toBuildingId)?.push(i);
  });
  const maxInDegree = Math.max(1, ...graph.nodes.map((n) => n.inDegree));

  return {
    meta,
    source,
    graph,
    world,
    nodeById: graphIndex.nodeById,
    outgoing: graphIndex.outgoing,
    incoming: graphIndex.incoming,
    graphDistrictById: graphIndex.districtById,
    buildingById,
    buildingIndex,
    districtById,
    roadsByBuilding,
    maxInDegree,
    brokenPages: pagesWithBrokenLinks(graph),
    nodeOf: (buildingId) => graphIndex.nodeById.get(buildingById.get(buildingId)?.pageId),
    /**
     * Walk-mode spawn on the sidewalk in front of a page's door, looking at
     * the house ("house") or away from it toward the street ("street").
     */
    spawnAtDoor(pageId, look = "house") {
      const b = buildingById.get(`b:${pageId}`);
      if (!b?.door) return { x: 0, z: (world.plaza?.radius ?? 10) - 2, yaw: 0 };
      const [fx, fz] = b.door.facing;
      // Looking at the house: stand back across the sidewalk to see its facade.
      const back = look === "house" ? 2.4 : 0;
      const x = b.door.step[0] + fx * back;
      const z = b.door.step[1] + fz * back;
      // Camera looks along (−sin yaw, −cos yaw).
      const dir = look === "house" ? [-fx, -fz] : [fx, fz];
      return { x, z, yaw: Math.atan2(-dir[0], -dir[1]) };
    },
    /** Buildings connected to `buildingId` by a drawn road. */
    relatedBuildings(buildingId) {
      const related = new Set();
      for (const i of roadsByBuilding.get(buildingId) ?? []) {
        const road = world.roads[i];
        related.add(road.fromBuildingId === buildingId ? road.toBuildingId : road.fromBuildingId);
      }
      return related;
    },
  };
}

/** Layouts with real streets, doors and walking: the town and the metropolis. */
export function isStreetLayout(layout) {
  return layout === "street" || layout === "metropolis";
}
