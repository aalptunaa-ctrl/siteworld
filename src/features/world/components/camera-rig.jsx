/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";

import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { useWorldStore } from "@/stores/world-store";

import { useWorldData } from "../world-context";

import { publishCamera } from "./camera-state.js";

/** Starting view: three-quarter overview of the whole city. */
export function overviewPose(radius, azimuth = Math.PI / 4, tallest = 0) {
  const r = Math.max(24, radius);
  // Skylines need a higher, farther viewpoint so the towers don't fill the frame.
  const distance = Math.max(r * 1.75, tallest * 2);
  const elevation = tallest > r * 0.6 ? 0.72 : 0.62;
  return {
    target: [0, 0, 0],
    position: [
      Math.sin(azimuth) * Math.cos(elevation) * distance,
      Math.sin(elevation) * distance,
      Math.cos(azimuth) * Math.cos(elevation) * distance,
    ],
  };
}

/**
 * Orbit controls plus animated camera commands (focus building, focus
 * district, fit, reset, zoom). Commands arrive through the world store, so
 * UI code never touches Three.js objects. GSAP tweens target and position
 * together; reduced motion jumps instantly.
 *
 * `variant="hero"`: slow auto-rotation with a slight pointer parallax and no
 * user controls — the landing-page preview.
 */
export function CameraRig({ variant = "full" }) {
  const { world, buildingById, districtById } = useWorldData();
  const command = useWorldStore((s) => s.cameraCommand);
  const reducedMotion = usePrefersReducedMotion();
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controlsRef = useRef(null);
  const tweenRef = useRef(null);
  const radius = Math.max(24, world.bounds.radius);
  const tallest = world.bounds.max[1];
  const hero = variant === "hero";

  const animateTo = useCallback(
    (target, position, duration = 1.2) => {
      const controls = controlsRef.current;
      if (!controls) return;
      tweenRef.current?.kill();
      if (reducedMotion) {
        controls.target.set(...target);
        camera.position.set(...position);
        controls.update();
        return;
      }
      const from = {
        tx: controls.target.x,
        ty: controls.target.y,
        tz: controls.target.z,
        px: camera.position.x,
        py: camera.position.y,
        pz: camera.position.z,
      };
      tweenRef.current = gsap.to(from, {
        tx: target[0],
        ty: target[1],
        tz: target[2],
        px: position[0],
        py: position[1],
        pz: position[2],
        duration,
        ease: "power3.inOut",
        onUpdate: () => {
          controls.target.set(from.tx, from.ty, from.tz);
          camera.position.set(from.px, from.py, from.pz);
          controls.update();
        },
      });
    },
    [camera, reducedMotion],
  );

  /** Keep the current viewing direction, move to `distance` from `target`. */
  const poseAround = useCallback(
    (target, distance, minElevation = 0.42) => {
      const controls = controlsRef.current;
      const dir = new THREE.Vector3().subVectors(camera.position, controls?.target ?? new THREE.Vector3());
      if (dir.lengthSq() < 1e-6) dir.set(1, 1, 1);
      dir.normalize();
      if (dir.y < Math.sin(minElevation)) {
        dir.y = Math.sin(minElevation);
        dir.normalize();
      }
      return [target[0] + dir.x * distance, target[1] + dir.y * distance, target[2] + dir.z * distance];
    },
    [camera],
  );

  useEffect(() => {
    if (!command || hero) return;
    const controls = controlsRef.current;
    if (!controls) return;
    switch (command.type) {
      case "focus-building": {
        const b = buildingById.get(command.target);
        if (!b) return;
        const target = [b.position[0], b.size[1] * 0.45, b.position[2]];
        // Far enough to see the building with its neighbours and roads.
        // In a skyline, look down from above the neighbours instead of between them.
        const skyline = tallest > radius * 0.6;
        const distance = skyline
          ? Math.max(70, b.size[1] * 1.3 + 45)
          : Math.max(42, b.size[1] * 2.4 + Math.max(b.size[0], b.size[2]) * 4);
        animateTo(target, poseAround(target, distance, skyline ? 1.0 : 0.72));
        break;
      }
      case "focus-district": {
        const d = districtById.get(command.target);
        if (!d) return;
        const target = [d.center[0], 0, d.center[1]];
        animateTo(target, poseAround(target, Math.max(22, d.radius * 2.3), 0.6));
        break;
      }
      case "focus-entrance": {
        const b = buildingById.get(command.target);
        if (!b) return;
        const [sx, sz] = b.door?.step ?? [b.position[0], b.position[2]];
        const [fx, fz] = b.door?.facing ?? [0, 1];
        animateTo([sx, 1.5, sz], [sx + fx * 9, 4.5, sz + fz * 9], 0.85);
        break;
      }
      case "restore": {
        animateTo(command.pose.target, command.pose.position, 1.1);
        break;
      }
      case "focus-point": {
        const [x, z] = command.point;
        const target = [x, 0, z];
        animateTo(target, poseAround(target, Math.max(60, radius * 0.7), 0.8));
        break;
      }
      case "fit": {
        const azimuth = Math.atan2(
          camera.position.x - controls.target.x,
          camera.position.z - controls.target.z,
        );
        const pose = overviewPose(radius, azimuth, tallest);
        animateTo(pose.target, pose.position);
        break;
      }
      case "reset": {
        const pose = overviewPose(radius, undefined, tallest);
        animateTo(pose.target, pose.position);
        break;
      }
      case "zoom": {
        const dir = new THREE.Vector3().subVectors(camera.position, controls.target);
        const length = THREE.MathUtils.clamp(
          dir.length() * (command.amount ?? 1),
          controls.minDistance,
          controls.maxDistance,
        );
        dir.setLength(length);
        const t = controls.target;
        animateTo([t.x, t.y, t.z], [t.x + dir.x, t.y + dir.y, t.z + dir.z], 0.45);
        break;
      }
    }
  }, [command, hero, animateTo, poseAround, buildingById, districtById, camera, radius, tallest]);

  useEffect(() => () => tweenRef.current?.kill(), []);

  // A different world (e.g. switching Town ↔ Metropolis) starts from its overview.
  const worldId = world.id;
  const lastWorld = useRef(worldId);
  useEffect(() => {
    if (lastWorld.current === worldId || hero) return;
    lastWorld.current = worldId;
    const pose = overviewPose(radius, undefined, tallest);
    animateTo(pose.target, pose.position, 1.4);
  }, [worldId, hero, radius, tallest, animateTo]);

  // Hero on wide screens: shift the projection so the city sits to the right
  // of the headline instead of behind it.
  useEffect(() => {
    if (!hero) return;
    if (size.width >= 1024)
      camera.setViewOffset(size.width, size.height, -size.width * 0.2, 0, size.width, size.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    return () => {
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
  }, [hero, camera, size.width, size.height]);

  // Keep the orbit target inside the city so users can't pan into the void.
  const clampTarget = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const t = controls.target;
    const [bx0, , bz0] = world.bounds.min;
    const [bx1, , bz1] = world.bounds.max;
    const limit = Math.max(radius * 1.15, Math.hypot(Math.max(-bx0, bx1), Math.max(-bz0, bz1)));
    const flat = Math.hypot(t.x, t.z);
    if (flat > limit) {
      const k = limit / flat;
      const dx = t.x * k - t.x;
      const dz = t.z * k - t.z;
      t.x += dx;
      t.z += dz;
      camera.position.x += dx;
      camera.position.z += dz;
    }
    t.y = THREE.MathUtils.clamp(t.y, 0, Math.max(24, tallest * 0.6));
  }, [camera, radius, tallest, world.bounds]);

  // Hero: gentle parallax toward the pointer. The hero canvas ignores
  // pointer events (so the page scrolls normally), so listen on the window.
  const pointer = useRef(new THREE.Vector2());
  const parallax = useRef(new THREE.Vector2());
  useEffect(() => {
    if (!hero || reducedMotion) return;
    const onMove = (event) => {
      pointer.current.set(
        (event.clientX / window.innerWidth) * 2 - 1,
        -(event.clientY / window.innerHeight) * 2 + 1,
      );
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [hero, reducedMotion]);
  useFrame(() => {
    if (!hero && controlsRef.current) publishCamera(camera, controlsRef.current.target);
    if (!hero || reducedMotion || !controlsRef.current) return;
    parallax.current.lerp(pointer.current, 0.03);
    controlsRef.current.target.set(parallax.current.x * 3, parallax.current.y * 1.5, 0);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enableRotate={!hero}
      enablePan={!hero}
      enableZoom={!hero}
      autoRotate={hero && !reducedMotion}
      autoRotateSpeed={0.35}
      minDistance={6}
      maxDistance={Math.max(radius * 3.4, tallest * 4)}
      minPolarAngle={0.12}
      maxPolarAngle={1.36}
      screenSpacePanning={false}
      onChange={clampTarget}
      onStart={() => tweenRef.current?.kill()}
    />
  );
}
