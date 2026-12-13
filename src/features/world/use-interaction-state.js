/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useMemo } from "react";

import { useWorldStore } from "@/stores/world-store";

import { hasActiveFilters, matchesFilters } from "./filters.js";
import { useWorldData } from "./world-context";

/**
 * Derives per-building and per-road emphasis from the store: hover,
 * selection, district focus and filters. Shared by the 3D scene and the 2D
 * map so both agree on what is highlighted and what is dimmed.
 *
 * Returns typed arrays indexed like `world.buildings` / `world.roads`:
 * highlight 0–1, dim 0–1, selected 0/1 and road direction relative to the
 * selected building (0 none, 1 outgoing, 2 incoming, 3 both).
 */
export function useInteractionState() {
  const lookup = useWorldData();
  const selected = useWorldStore((s) => s.selectedBuildingId);
  const hovered = useWorldStore((s) => s.hoveredBuildingId);
  const focusedDistrict = useWorldStore((s) => s.focusedDistrictId);
  const filters = useWorldStore((s) => s.filters);

  return useMemo(() => {
    const { world, graph } = lookup;
    const buildingCount = world.buildings.length;
    const roadCount = world.roads.length;
    const highlight = new Float32Array(buildingCount);
    const dim = new Float32Array(buildingCount);
    const isSelected = new Float32Array(buildingCount);
    const roadHighlight = new Float32Array(roadCount);
    const roadDim = new Float32Array(roadCount);
    const roadDirection = new Uint8Array(roadCount);

    const filtering = hasActiveFilters(filters);
    const matches = new Set(
      filtering
        ? graph.nodes.filter((n) => matchesFilters(n, filters, lookup.brokenPages)).map((n) => `b:${n.id}`)
        : [],
    );

    const focus = selected ?? hovered;
    const related = focus ? lookup.relatedBuildings(focus) : null;
    const district = focusedDistrict ? lookup.districtById.get(focusedDistrict) : null;
    const inDistrict = district ? new Set(district.buildingIds) : null;

    world.buildings.forEach((b, i) => {
      let d = 0;
      if (filtering && !matches.has(b.id)) d = Math.max(d, 0.82);
      if (inDistrict && !inDistrict.has(b.id)) d = Math.max(d, 0.6);
      if (focus && b.id !== focus && !related.has(b.id)) d = Math.max(d, selected ? 0.55 : 0.22);
      dim[i] = d;
      if (b.id === selected) {
        highlight[i] = 1;
        isSelected[i] = 1;
      } else if (b.id === hovered) {
        highlight[i] = 0.7;
      } else if (selected && related.has(b.id)) {
        highlight[i] = 0.3;
      }
    });

    world.roads.forEach((road, i) => {
      const touchesFocus = focus && (road.fromBuildingId === focus || road.toBuildingId === focus);
      if (touchesFocus) {
        roadHighlight[i] = selected ? 1 : 0.6;
        const outgoing = road.fromBuildingId === focus;
        roadDirection[i] = road.bidirectional ? 3 : outgoing ? 1 : 2;
      } else if (focus) {
        roadDim[i] = selected ? 0.8 : 0.4;
      }
      if (filtering && !(matches.has(road.fromBuildingId) && matches.has(road.toBuildingId))) {
        roadDim[i] = Math.max(roadDim[i], 0.85);
      }
      if (inDistrict && !(inDistrict.has(road.fromBuildingId) || inDistrict.has(road.toBuildingId))) {
        roadDim[i] = Math.max(roadDim[i], 0.7);
      }
    });

    return {
      highlight,
      dim,
      isSelected,
      roadHighlight,
      roadDim,
      roadDirection,
      filtering,
      matchCount: matches.size,
    };
  }, [lookup, selected, hovered, focusedDistrict, filters]);
}
