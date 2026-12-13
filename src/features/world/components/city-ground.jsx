/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { districtColor } from "@/features/world/graph/classify.js";
import { useWorldStore } from "@/stores/world-store";

import { beaconFor } from "../encoding.js";
import { isStreetLayout, useWorldData } from "../world-context";

import {
  createDistrictMaterial,
  createGroundMaterial,
  createParticleMaterial,
  createShadowMaterial,
} from "./materials.js";
import { withEnv } from "./environment";

/** Night ground plane with a survey grid that fades into the fog. */
export function CityGround() {
  const { world } = useWorldData();
  const radius = Math.max(30, world.bounds.radius);
  const material = useMemo(() => withEnv(createGroundMaterial(radius)), [radius]);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.01} material={material} raycast={() => null}>
      <circleGeometry args={[radius * 6, 96]} />
    </mesh>
  );
}

/** Soft square contact shadows under every building — cheaper than shadow maps. */
export function ContactShadows() {
  const { world } = useWorldData();
  const ref = useRef(null);
  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const material = useMemo(() => createShadowMaterial(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    world.buildings.forEach((b, i) => {
      q.setFromAxisAngle(up, b.rotationY);
      const spread = 1.5 + Math.min(1.2, b.size[1] / 12);
      m.compose(
        new THREE.Vector3(b.position[0], 0.012, b.position[2]),
        q,
        new THREE.Vector3(b.size[0] * spread, 1, b.size[2] * spread),
      );
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [world]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, world.buildings.length]}
      raycast={() => null}
      renderOrder={1}
    />
  );
}

/** District plates (organic layout). Their name labels live in `labels/world-labels.jsx`. */
export function Districts() {
  const { world } = useWorldData();
  const focused = useWorldStore((s) => s.focusedDistrictId);
  return (
    <group>
      {world.districts.map((district) => (
        <DistrictPlate key={district.id} district={district} focused={focused} />
      ))}
    </group>
  );
}

function DistrictPlate({ district, focused }) {
  const street = isStreetLayout(useWorldData().world.layout);
  const color = districtColor(district.colorKey);
  const material = useMemo(() => createDistrictMaterial(color, district.radius), [color, district.radius]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    material.uniforms.uStrength.value = focused === null ? 1 : focused === district.id ? 2.2 : 0.45;
  }, [material, focused, district.id]);

  const [cx, cz] = district.center;

  return (
    <group>
      {street ? null : (
        <mesh
          position={[cx, 0.02, cz]}
          rotation-x={-Math.PI / 2}
          material={material}
          raycast={() => null}
          renderOrder={1}
        >
          <circleGeometry args={[district.radius, 72]} />
        </mesh>
      )}
    </group>
  );
}

/** Red (critical) and amber (serious) warning lights above problem buildings. */
export function Beacons() {
  const lookup = useWorldData();
  const mode = useWorldStore((s) => s.mode);
  const ref = useRef(null);
  const materialRef = useRef(null);

  const beacons = useMemo(() => {
    const list = [];
    for (const b of lookup.world.buildings) {
      const level = beaconFor(lookup.nodeById.get(b.pageId));
      if (level) list.push({ b, level });
    }
    return list;
  }, [lookup]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh || beacons.length === 0) return;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    beacons.forEach(({ b, level }, i) => {
      m.makeTranslation(b.position[0], b.size[1] + 0.55, b.position[2]);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(level === "critical" ? "#ff5470" : "#ffa043"));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [beacons]);

  useFrame(({ clock }) => {
    if (materialRef.current)
      materialRef.current.opacity = 0.55 + 0.45 * Math.sin(clock.elapsedTime * 3.2) ** 2;
  });

  if (beacons.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, beacons.length]}
      visible={mode === "city" || mode === "health"}
      raycast={() => null}
    >
      <sphereGeometry args={[0.24, 12, 8]} />
      <meshBasicMaterial ref={materialRef} transparent toneMapped={false} />
    </instancedMesh>
  );
}

/** Ambient drifting particles — decoration only, never data. */
export function Particles({ count }) {
  const { world } = useWorldData();
  const radius = Math.max(30, world.bounds.radius) * 1.1;
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    // Deterministic scatter (golden-angle disc) so reloads look identical.
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt((i + 0.5) / count) * radius;
      const a = i * 2.399963;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = ((i * 7919) % 2800) / 100;
      positions[i * 3 + 2] = Math.sin(a) * r;
      speeds[i] = 0.25 + ((i * 104729) % 100) / 160;
    }
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    const pixelRatio = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);
    return { geometry: g, material: createParticleMaterial(pixelRatio) };
  }, [count, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame((_, delta) => {
    material.uniforms.uTime.value += delta;
  });
  if (count === 0) return null;
  return <points geometry={geometry} material={material} raycast={() => null} />;
}
