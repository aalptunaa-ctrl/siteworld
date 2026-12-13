/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";

import { useWorldStore } from "@/stores/world-store";

import { distanceToSegment, pushOutOfRect } from "../engine/geometry.js";
import { resetWalkInput, walkInput } from "../walk-input.js";
import { useWorldData } from "../world-context";

import { publishCamera } from "./camera-state.js";

const EYE = 0.9;
const RADIUS = 0.32;
const SPEED = 3.4;
const RUN = 2;
const TURN = 1.9;
const LOOK = 0.0042;
const DOOR_RANGE = 1.5;

/**
 * First-person walking at street level. Keyboard: W/S or ↑/↓ to walk, A/D
 * to sidestep, ←/→ to turn, Shift to run, E or Enter to go through a door.
 * Drag to look around. Houses are solid: the walker slides along walls.
 */
export function WalkControls() {
  const lookup = useWorldData();
  const { world } = lookup;
  const spawn = useWorldStore((s) => s.walkSpawn);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const state = useRef({ x: 0, z: 0, yaw: 0, pitch: -0.05 });
  const keys = useRef(new Set());

  const solids = useMemo(
    () =>
      world.buildings.map((b) => ({
        x: b.position[0],
        z: b.position[2],
        w: b.size[0] + 0.05,
        d: b.size[2] + 0.05,
        rotationY: b.rotationY,
      })),
    [world],
  );
  const limit = world.bounds.radius * 1.25;

  // Spawn, and street-level camera / fog for the duration of the walk.
  useEffect(() => {
    const s = state.current;
    s.x = spawn?.x ?? 0;
    s.z = spawn?.z ?? 0;
    s.yaw = spawn?.yaw ?? 0;
    s.pitch = -0.05;
  }, [spawn]);

  useEffect(() => {
    const prev = { near: camera.near, fov: camera.fov, fogNear: scene.fog?.near, fogFar: scene.fog?.far };
    camera.near = 0.05;
    camera.fov = 68;
    camera.updateProjectionMatrix();
    if (scene.fog) {
      scene.fog.near = 12;
      scene.fog.far = 70;
    }
    return () => {
      camera.near = prev.near;
      camera.fov = prev.fov;
      camera.updateProjectionMatrix();
      if (scene.fog) {
        scene.fog.near = prev.fogNear;
        scene.fog.far = prev.fogFar;
      }
      resetWalkInput();
    };
  }, [camera, scene]);

  // Keyboard.
  useEffect(() => {
    const typing = (e) => e.target instanceof HTMLElement && e.target.closest("input, textarea, select");
    const down = (e) => {
      if (typing(e)) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
      if (e.code === "KeyE" || e.code === "Enter") {
        const door = useWorldStore.getState().nearDoorPageId;
        if (door) useWorldStore.getState().enterInterior(door);
        return;
      }
      keys.current.add(e.code);
    };
    const up = (e) => keys.current.delete(e.code);
    const clear = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);

  // Drag to look (mouse, pen and touch).
  useEffect(() => {
    const el = gl.domElement;
    let last = null;
    const onDown = (e) => {
      last = [e.clientX, e.clientY];
    };
    const onMove = (e) => {
      if (!last) return;
      const s = state.current;
      s.yaw -= (e.clientX - last[0]) * LOOK;
      s.pitch = Math.max(-1.1, Math.min(0.9, s.pitch - (e.clientY - last[1]) * LOOK));
      last = [e.clientX, e.clientY];
    };
    const onUp = () => {
      last = null;
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [gl]);

  useFrame((_, rawDelta) => {
    publishCamera(camera);
    const delta = Math.min(rawDelta, 0.05);
    const s = state.current;
    const k = keys.current;
    const fwd =
      (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) -
      (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) +
      walkInput.forward;
    const strafe = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0);
    const turn = (k.has("ArrowLeft") ? 1 : 0) - (k.has("ArrowRight") ? 1 : 0) + walkInput.turn;
    s.yaw += turn * TURN * delta;

    const speed = SPEED * (k.has("ShiftLeft") || k.has("ShiftRight") ? RUN : 1) * delta;
    const fx = -Math.sin(s.yaw);
    const fz = -Math.cos(s.yaw);
    let x = s.x + (fx * fwd + -fz * strafe) * speed;
    let z = s.z + (fz * fwd + fx * strafe) * speed;

    // Slide along walls: resolve against nearby houses a couple of times.
    for (let pass = 0; pass < 2; pass++) {
      for (const r of solids) {
        if (Math.abs(r.x - x) > 6 || Math.abs(r.z - z) > 6) continue;
        const out = pushOutOfRect(x, z, RADIUS, r);
        if (out) [x, z] = out;
      }
    }
    const dist = Math.hypot(x, z);
    if (dist > limit) {
      x *= limit / dist;
      z *= limit / dist;
    }
    s.x = x;
    s.z = z;

    camera.position.set(x, EYE, z);
    camera.rotation.set(s.pitch, s.yaw, 0, "YXZ");

    // Nearest door in front of the walker.
    let door = null;
    let best = DOOR_RANGE;
    for (const b of world.buildings) {
      if (!b.door) continue;
      const dx = b.door.step[0] - x;
      const dz = b.door.step[1] - z;
      const d = Math.hypot(dx, dz);
      if (d < best && fx * -b.door.facing[0] + fz * -b.door.facing[1] > 0.2) {
        best = d;
        door = b.pageId;
      }
    }
    const store = useWorldStore.getState();
    store.setNearDoor(door);

    // Street name under the walker.
    let street = null;
    if (Math.hypot(x, z) < (world.plaza?.radius ?? 0)) street = "Central Plaza";
    else {
      for (const st of world.streets ?? []) {
        if (distanceToSegment(x, z, st.start[0], st.start[1], st.end[0], st.end[1]) < st.width / 2 + 1.6) {
          street = st.name;
          break;
        }
      }
    }
    store.setCurrentStreet(street);
  });

  return null;
}
