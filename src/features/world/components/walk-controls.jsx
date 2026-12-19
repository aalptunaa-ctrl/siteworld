/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";

import { useWorldStore } from "@/stores/world-store";

import { distanceToSegment, pushOutOfRect } from "../engine/geometry.js";
import { resetWalkInput, walkInput } from "../walk-input.js";
import { useWorldData } from "../world-context";

import { publishCamera } from "./camera-state.js";
import { createPerson, usePeopleModels } from "./people";

const EYE = 0.9;
const RADIUS = 0.32;
const SPEED = 3.4;
const RUN = 2;
const TURN = 1.9;
const LOOK = 0.0042;
const DOOR_RANGE = 1.5;
// Third-person view: the camera trails the walker's figure.
const FOLLOW = 3.1;
const FOLLOW_EYE = 1.45;
// Seen from behind the walker moves at a human pace (the step matches it).
const THIRD_SPEED = 2.1;
const AVATAR_MODEL = "man-casual";

/**
 * First-person walking at street level. Keyboard: W/S or ↑/↓ to walk, A/D
 * to sidestep, ←/→ to turn, Shift to run, E or Enter to go through a door.
 * Drag to look around. Houses are solid: the walker slides along walls.
 * V switches between seeing your own figure from behind (default) and
 * first person.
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
  const third = useWorldStore((s) => s.walkView === "third");
  const avatar = useRef({ x: 0, z: 0, yaw: 0 });
  const models = usePeopleModels();
  const person = useMemo(() => {
    const model = models?.find((m) => m.file === AVATAR_MODEL);
    return model ? createPerson(model) : null;
  }, [models]);
  useEffect(() => () => person?.dispose(), [person]);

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
    Object.assign(avatar.current, { x: s.x, z: s.z, yaw: s.yaw + Math.PI });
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
      if (e.code === "KeyV") {
        useWorldStore.getState().toggleWalkView();
        return;
      }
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

    const running = k.has("ShiftLeft") || k.has("ShiftRight");
    const speed = (third ? THIRD_SPEED : SPEED) * (running ? RUN : 1) * delta;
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
    const moved = Math.hypot(x - s.x, z - s.z);
    const mx = x - s.x;
    const mz = z - s.z;
    s.x = x;
    s.z = z;

    // The figure: faces where it walks, its step matched to the distance covered.
    const a = avatar.current;
    a.x = x;
    a.z = z;
    if (moved > 1e-4) {
      let d = Math.atan2(mx, mz) - a.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      a.yaw += d * Math.min(1, delta * 10);
    }
    if (person) {
      person.root.position.set(x, 0.06, z);
      person.root.rotation.y = a.yaw;
      person.setMotion(delta > 0 ? moved / delta : 0, running);
      person.update(delta);
    }

    if (third) {
      // Behind and a little above the figure; pulled in when a wall is in the way.
      const cp = Math.cos(s.pitch);
      const bx = Math.sin(s.yaw) * cp;
      const by = -Math.sin(s.pitch);
      const bz = Math.cos(s.yaw) * cp;
      let dist = FOLLOW;
      for (let t = 0.3; t <= FOLLOW; t += 0.2) {
        const px = x + bx * t;
        const pz = z + bz * t;
        if (
          solids.some(
            (r) => Math.abs(r.x - px) < 6 && Math.abs(r.z - pz) < 6 && pushOutOfRect(px, pz, 0.15, r),
          )
        ) {
          dist = Math.max(0.35, t - 0.3);
          break;
        }
      }
      // Closer in means higher up, looking over the shoulder rather than into the head.
      const lift = (FOLLOW - dist) * 0.45;
      camera.position.set(x + bx * dist, Math.max(0.35, FOLLOW_EYE + by * dist + lift), z + bz * dist);
      // Aim a little ahead of the figure, so it stays in view however close the camera gets.
      const ahead = 0.6 + 2.2 * (dist / FOLLOW);
      camera.lookAt(x - bx * ahead, 1.15 - by * ahead, z - bz * ahead);
    } else {
      camera.position.set(x, EYE, z);
      camera.rotation.set(s.pitch, s.yaw, 0, "YXZ");
    }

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

  return person ? <primitive object={person.root} visible={third} /> : null;
}
