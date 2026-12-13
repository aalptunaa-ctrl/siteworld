/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";

import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { useUiStore } from "@/stores/ui-store";
import { useWorldStore } from "@/stores/world-store";

import { useInteractionState } from "../use-interaction-state.js";
import { isStreetLayout, useWorldData } from "../world-context";

import { createRoadMaterial } from "./materials.js";

const STREET_WIDTH = 0.3;
const ARC_WIDTH = 0.16;
const STATE_WIDTH = 512;

/** Mode → how strongly streets and arcs show. Network mode puts links first. */
const visibilityByMode = {
  city: { streets: 1, arcs: 0.55 },
  network: { streets: 1.2, arcs: 1.6 },
  technical: { streets: 0.45, arcs: 0.2 },
  health: { streets: 0.55, arcs: 0.3 },
  seo: { streets: 0.5, arcs: 0.25 },
  accessibility: { streets: 0.45, arcs: 0.2 },
  performance: { streets: 0.45, arcs: 0.2 },
};

/**
 * All roads as one ribbon mesh. Per-road emphasis lives in a small RGBA
 * texture indexed by road, so a selection change rewrites a few bytes
 * instead of the vertex buffers.
 */
export function Roads() {
  const { world } = useWorldData();
  const mode = useWorldStore((s) => s.mode);
  const walking = useWorldStore((s) => s.viewMode === "walk");
  const emphasis = useInteractionState();
  const reducedMotion = usePrefersReducedMotion();

  const geometry = useMemo(() => buildRibbons(world.roads), [world]);

  const stateTexture = useMemo(() => {
    const count = Math.max(1, world.roads.length);
    const height = Math.ceil(count / STATE_WIDTH);
    const width = Math.min(count, STATE_WIDTH);
    const texture = new THREE.DataTexture(
      new Uint8Array(width * height * 4),
      width,
      height,
      THREE.RGBAFormat,
    );
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }, [world]);

  const material = useMemo(() => {
    const m = createRoadMaterial(stateTexture);
    m.uniforms.uStateWidth.value = stateTexture.image.width;
    return m;
  }, [stateTexture]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => stateTexture.dispose(), [stateTexture]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    const v = visibilityByMode[mode] ?? visibilityByMode.city;
    // On real streets the navigation routes are a faint guide line until selected.
    const streetFactor = isStreetLayout(world.layout) ? (walking ? 0.12 : 0.35) : 1;
    material.uniforms.uStreetVisibility.value = v.streets * streetFactor;
    material.uniforms.uArcVisibility.value = v.arcs * (walking ? 0.4 : 1);
  }, [material, mode, world.layout, walking]);

  useEffect(() => {
    material.uniforms.uFlow.value = reducedMotion ? 0 : 1;
  }, [material, reducedMotion]);

  // Additive glow vanishes on a daylight ground; blend normally by day.
  const day = useUiStore((s) => s.timeOfDay === "day");
  useEffect(() => {
    material.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending;
    material.needsUpdate = true;
  }, [material, day]);

  useLayoutEffect(() => {
    const data = stateTexture.image.data;
    const dirByte = [0, 85, 170, 255];
    for (let i = 0; i < world.roads.length; i++) {
      data[i * 4] = Math.round(emphasis.roadHighlight[i] * 255);
      data[i * 4 + 1] = Math.round(emphasis.roadDim[i] * 255);
      data[i * 4 + 2] = dirByte[emphasis.roadDirection[i]];
      data[i * 4 + 3] = 255;
    }
    stateTexture.needsUpdate = true;
  }, [stateTexture, world, emphasis]);

  useFrame((_, delta) => {
    material.uniforms.uTime.value += delta;
  });

  if (world.roads.length === 0) return null;
  return <mesh geometry={geometry} material={material} raycast={() => null} renderOrder={2} />;
}

/** Ribbon geometry: two vertices per path sample, offset sideways in XZ. */
function buildRibbons(roads) {
  let vertexCount = 0;
  let indexCount = 0;
  for (const road of roads) {
    vertexCount += road.path.length * 2;
    indexCount += (road.path.length - 1) * 6;
  }
  const position = new Float32Array(vertexCount * 3);
  const t = new Float32Array(vertexCount);
  const side = new Float32Array(vertexCount);
  const roadIndex = new Float32Array(vertexCount);
  const meta = new Float32Array(vertexCount * 3);
  const index = new Uint32Array(indexCount);

  let v = 0;
  let ix = 0;
  roads.forEach((road, ri) => {
    const pts = road.path;
    const width = road.kind === "arc" ? ARC_WIDTH : STREET_WIDTH;
    let length = 0;
    for (let i = 1; i < pts.length; i++) {
      length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    }
    const base = v;
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let dx = next[0] - prev[0];
      let dz = next[2] - prev[2];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      // Perpendicular on the ground plane.
      const px = -dz * width * 0.5;
      const pz = dx * width * 0.5;
      for (const s of [-1, 1]) {
        position[v * 3] = pts[i][0] + px * s;
        position[v * 3 + 1] = pts[i][1];
        position[v * 3 + 2] = pts[i][2] + pz * s;
        t[v] = i / (pts.length - 1);
        side[v] = s;
        roadIndex[v] = ri;
        meta[v * 3] = length;
        meta[v * 3 + 1] = road.kind === "arc" ? 1 : 0;
        meta[v * 3 + 2] = road.isBroken ? 1 : 0;
        v++;
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = base + i * 2;
      index.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], ix);
      ix += 6;
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("aT", new THREE.BufferAttribute(t, 1));
  geometry.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
  geometry.setAttribute("aRoad", new THREE.BufferAttribute(roadIndex, 1));
  geometry.setAttribute("aMeta", new THREE.BufferAttribute(meta, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
