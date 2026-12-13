/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame } from "@react-three/fiber";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { useWorldStore } from "@/stores/world-store";

import { encodeBuilding, hexToRgb, mixRgb } from "../encoding.js";
import { chunkBuildings } from "../engine/city-intel.js";
import { districtColor } from "../graph/classify.js";
import { useInteractionState } from "../use-interaction-state.js";
import { useWorldData } from "../world-context";

import { envUniforms, withEnv } from "./environment";
import { createBuildingMaterial } from "./materials.js";

const RISE_SECONDS = 2.4;
const DOOR_GLOW = hexToRgb("#ffd59a");
const NIGHT = hexToRgb("#0a1330");

/** Window grid (column width, floor height) per layout: houses vs towers. */
const WINDOW_GRID = { street: [0.85, 1.15], metropolis: [0.55, 0.85], organic: [0.62, 0.78] };
const MAST = hexToRgb("#2a3350");

/** Detail blocks drop out at distance (LOD); bodies and large roofs stay. */
const DETAIL_ROLES = new Set(["mast", "neon", "door", "awning"]);
function isDetail(building, block) {
  if (DETAIL_ROLES.has(block.role)) return true;
  if (block.role !== "roof") return false;
  const volume = block.size[0] * block.size[1] * block.size[2];
  return volume < 0.06 * building.size[0] * building.size[1] * building.size[2];
}

/** Chunks mounted per frame while a large city streams in. */
const CHUNKS_PER_FRAME = 3;

/**
 * All buildings as instanced blocks, split two ways:
 *
 * - by spatial chunk (`chunkBuildings`): each chunk is its own InstancedMesh,
 *   so off-screen chunks are frustum-culled and raycasts test only chunks
 *   under the pointer. Chunks mount progressively from the landmark outward.
 * - by shape: houses mix boxes (walls, slabs, doors, awnings) with gable roofs.
 *
 * `blockBuilding[instanceId]` maps a ray hit back to its building. Colors and
 * emphasis are instanced attributes updated in place.
 */
export function Buildings({ interactive = true, windows = true, animateIn = true, progressive = true }) {
  const { world } = useWorldData();
  const reducedMotion = usePrefersReducedMotion();
  const grow = useRef(animateIn && !reducedMotion ? 0 : 1);
  const material = useMemo(() => withEnv(createBuildingMaterial()), []);
  useEffect(() => () => material.dispose(), [material]);
  const chunks = useMemo(() => chunkBuildings(world), [world]);
  const [ready, setReady] = useState(() =>
    progressive ? Math.min(chunks.length, CHUNKS_PER_FRAME) : chunks.length,
  );
  const setProgress = useWorldStore((s) => s.setCityProgress);

  useEffect(() => {
    const radius = Math.max(40, world.bounds.radius);
    material.uniforms.uWindows.value = windows ? 1 : 0;
    material.uniforms.uWindowGrid.value.set(...(WINDOW_GRID[world.layout] ?? WINDOW_GRID.organic));
    material.uniforms.uGlass.value = world.layout === "metropolis" ? 1 : 0;
    material.uniforms.uDetailDistance.value = Math.max(150, radius * 1.4);
    material.uniforms.uWindowFar.value = Math.max(240, radius * 2.2);
  }, [material, windows, world.layout, world.bounds.radius]);

  useFrame((_, delta) => {
    material.uniforms.uTime.value += delta;
    if (grow.current < 1) {
      grow.current = reducedMotion ? 1 : Math.min(1, grow.current + delta / RISE_SECONDS);
      material.uniforms.uGrow.value = grow.current;
    }
    // See-through buildings for the underground layer.
    const ghost = envUniforms.uGhost.value > 0.01;
    if (material.transparent !== ghost) {
      material.transparent = ghost;
      material.depthWrite = !ghost;
    }
    if (ready < chunks.length) {
      const next = Math.min(chunks.length, ready + CHUNKS_PER_FRAME);
      setReady(next);
      setProgress?.(next / chunks.length);
    }
  });
  useEffect(() => {
    if (ready >= chunks.length) setProgress?.(1);
  }, [ready, chunks.length, setProgress]);

  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );

  return (
    <>
      {chunks.slice(0, ready).map((chunk) => (
        <Fragment key={chunk.id}>
          <BlockMesh shape="box" indices={chunk.indices} material={material} interactive={interactive} />
          <BlockMesh shape="gable" indices={chunk.indices} material={material} interactive={interactive} />
        </Fragment>
      ))}
    </>
  );
}

function BlockMesh({ shape, indices, material, interactive }) {
  const lookup = useWorldData();
  const { world, maxInDegree } = lookup;
  const mode = useWorldStore((s) => s.mode);
  const hover = useWorldStore((s) => s.hoverBuilding);
  const select = useWorldStore((s) => s.selectBuilding);
  const emphasis = useInteractionState();
  const meshRef = useRef(null);

  const layout = useMemo(() => {
    const blockBuilding = [];
    const blocks = [];
    const radius = world.bounds.radius || 1;
    for (const bi of indices) {
      const building = world.buildings[bi];
      const distance = Math.hypot(building.position[0], building.position[2]) / radius;
      for (const block of building.blocks) {
        if ((block.shape ?? "box") !== shape) continue;
        blocks.push({
          building,
          block,
          delay: Math.min(1, distance * 0.85 + ((building.seed % 97) / 97) * 0.15),
        });
        blockBuilding.push(bi);
      }
    }
    return { blocks, blockBuilding };
  }, [world, shape, indices]);

  const geometry = useMemo(() => {
    const g = shape === "gable" ? createGableGeometry() : new THREE.BoxGeometry(1, 1, 1);
    const n = Math.max(1, layout.blocks.length);
    g.setAttribute("aColor", new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aInfo", new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute("aState", new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    return g;
  }, [layout, shape]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    layout.blocks.forEach(({ building, block }, i) => {
      quaternion.setFromAxisAngle(up, building.rotationY);
      position.set(...block.offset).applyQuaternion(quaternion);
      position.x += building.position[0];
      position.z += building.position[2];
      scale.set(...block.size);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [layout]);

  useLayoutEffect(() => {
    const info = geometry.getAttribute("aInfo");
    layout.blocks.forEach(({ building, block, delay }, i) => {
      info.setXYZW(
        i,
        building.seed,
        building.litRatio,
        block.role === "neon" ? 2 : block.windows ? 1 : 0,
        delay,
      );
    });
    info.needsUpdate = true;
  }, [geometry, layout]);

  // Mode colors per block role: walls carry the data color; roofs are a
  // darker shade; doors glow warm so entrances read at night; awnings take
  // the district color.
  useLayoutEffect(() => {
    const color = geometry.getAttribute("aColor");
    const info = geometry.getAttribute("aInfo");
    const linear = new THREE.Color();
    layout.blocks.forEach(({ building, block }, i) => {
      const node = lookup.nodeById.get(building.pageId);
      const district = lookup.districtById.get(building.districtId);
      const { rgb, lit } = encodeBuilding(mode, node, { maxInDegree, colorKey: district.colorKey });
      let c = rgb;
      if (block.role === "roof") c = mixRgb(rgb, NIGHT, 0.5);
      else if (block.role === "mast") c = MAST;
      else if (block.role === "neon")
        c = mode === "city" ? hexToRgb(districtColor(district.colorKey)) : mixRgb(rgb, [1, 1, 1], 0.15);
      else if (block.role === "door") c = building.litRatio > 0 ? DOOR_GLOW : mixRgb(NIGHT, rgb, 0.3);
      else if (block.role === "awning")
        c = mode === "city" ? hexToRgb(districtColor(district.colorKey)) : mixRgb(rgb, NIGHT, 0.2);
      linear.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
      color.setXYZ(i, linear.r, linear.g, linear.b);
      info.setY(i, building.litRatio * lit);
    });
    color.needsUpdate = true;
    info.needsUpdate = true;
  }, [geometry, layout, lookup, mode, maxInDegree]);

  useLayoutEffect(() => {
    const state = geometry.getAttribute("aState");
    layout.blockBuilding.forEach((bi, i) => {
      const { building, block } = layout.blocks[i];
      state.setXYZW(
        i,
        emphasis.highlight[bi],
        emphasis.dim[bi],
        emphasis.isSelected[bi],
        isDetail(building, block) ? 1 : 0,
      );
    });
    state.needsUpdate = true;
  }, [geometry, layout, emphasis]);

  if (layout.blocks.length === 0) return null;

  const buildingAt = (instanceId) =>
    instanceId === undefined ? null : (world.buildings[layout.blockBuilding[instanceId]] ?? null);

  const handlers = interactive
    ? {
        onPointerMove: (event) => {
          event.stopPropagation();
          const building = buildingAt(event.instanceId);
          if (building) {
            hover(building.id);
            document.body.style.cursor = "pointer";
          }
        },
        onPointerOut: () => {
          hover(null);
          document.body.style.cursor = "";
        },
        onClick: (event) => {
          event.stopPropagation();
          const building = buildingAt(event.instanceId);
          if (building) select(building.id, { focus: useWorldStore.getState().viewMode === "orbit" });
        },
      }
    : { raycast: () => null };

  return <instancedMesh ref={meshRef} args={[geometry, material, layout.blocks.length]} {...handlers} />;
}

/**
 * Unit gable roof: base 1×1 at y = −0.5, ridge along x at y = 0.5.
 * Non-indexed so each face gets a flat normal.
 */
function createGableGeometry() {
  const A = [-0.5, -0.5, 0.5];
  const B = [0.5, -0.5, 0.5];
  const C = [0.5, -0.5, -0.5];
  const D = [-0.5, -0.5, -0.5];
  const E = [-0.5, 0.5, 0];
  const F = [0.5, 0.5, 0];
  const tris = [
    [A, B, F],
    [A, F, E], // front slope
    [C, D, E],
    [C, E, F], // back slope
    [B, C, F], // right gable end
    [D, A, E], // left gable end
    [A, D, C],
    [A, C, B], // bottom
  ];
  const positions = new Float32Array(tris.length * 9);
  tris.forEach((tri, i) => tri.forEach((v, k) => positions.set(v, i * 9 + k * 3)));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}
