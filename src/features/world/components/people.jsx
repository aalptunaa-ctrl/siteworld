/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

import { usePrefersReducedMotion } from "@/hooks/use-media-query";

import { planWalkers, stepWalker } from "../engine/pedestrians.js";
import { useWorldData } from "../world-context";

import { envUniforms } from "./environment";

/**
 * People in the city: rigged, clothed figures (CC0, Quaternius — see
 * public/models/people/LICENSE.txt) with real walk, run and idle cycles.
 * Women and men alternate, so the crowd is half and half.
 *
 * The walkers themselves are cheap plain data (engine/pedestrians.js); only
 * the ones nearest the camera get a figure, from a fixed pool per model, so a
 * big city costs no more than a small one.
 */

export const PEOPLE_MODELS = [
  { file: "woman-casual", woman: true },
  { file: "man-casual", woman: false },
  { file: "woman-formal", woman: true },
  { file: "man-suit", woman: false },
  { file: "woman-suit", woman: true },
  { file: "man-hoodie", woman: false },
  { file: "woman-worker", woman: true },
  { file: "man-worker", woman: false },
  { file: "woman-punk", woman: true },
  { file: "man-punk", woman: false },
];
const HEIGHT = { woman: 0.95, man: 1.02 }; // one unit ≈ walk-mode eye height + a bit
const FADE = 0.3; // seconds to blend between walking and standing

let loading = null;

/** Loads every model once per page; resolves to [{ scene, clips, scale, speed: { Walk, Run } }]. */
export function loadPeople() {
  if (loading) return loading;
  const loader = new GLTFLoader();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  loading = Promise.all(
    PEOPLE_MODELS.map(async (m) => {
      const gltf = await loader.loadAsync(`/models/people/${m.file}.glb`);
      const scene = gltf.scene;
      scene.traverse((o) => {
        if (o.isSkinnedMesh) {
          o.material = material;
          o.frustumCulled = false;
          o.raycast = () => null;
        }
      });
      const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
      const scale = (m.woman ? HEIGHT.woman : HEIGHT.man) / (size.y || 1);
      const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
      return {
        ...m,
        scene,
        clips,
        scale,
        speed: { Walk: groundSpeed(scene, clips.Walk) * scale, Run: groundSpeed(scene, clips.Run) * scale },
      };
    }),
  ).catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

/**
 * How fast a clip's feet move over the ground (model units per second), so
 * the animation can be played at exactly the speed the figure travels and the
 * feet don't slide. A foot sweeps its full range during the half cycle it is
 * planted: speed = 2 × range ÷ duration.
 */
function groundSpeed(scene, clip) {
  if (!clip) return 1;
  const copy = cloneSkinned(scene);
  const mixer = new THREE.AnimationMixer(copy);
  mixer.clipAction(clip).play();
  const foot = copy.getObjectByName("Foot.L");
  const hips = copy.getObjectByName("Hips");
  if (!foot || !hips) return 1;
  const f = new THREE.Vector3();
  const h = new THREE.Vector3();
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i <= 40; i++) {
    mixer.setTime((clip.duration * i) / 40);
    copy.updateMatrixWorld(true);
    foot.getWorldPosition(f);
    hips.getWorldPosition(h);
    min = Math.min(min, f.z - h.z);
    max = Math.max(max, f.z - h.z);
  }
  mixer.stopAllAction();
  return (2 * (max - min)) / clip.duration || 1;
}

/** The loaded models, or null until they arrive (or if they fail to). */
export function usePeopleModels() {
  const [models, setModels] = useState(null);
  useEffect(() => {
    let alive = true;
    loadPeople().then(
      (m) => alive && setModels(m),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);
  return models;
}

/**
 * One animated figure: a skinned copy of a model with its own mixer.
 * `setMotion(speed, run)` picks walk / run / idle and matches the step to the
 * speed; `update(dt)` advances the animation.
 */
export function createPerson(model, { seed = 0 } = {}) {
  const root = cloneSkinned(model.scene);
  root.scale.setScalar(model.scale);
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const name of ["Idle", "Walk", "Run"]) {
    if (!model.clips[name]) continue;
    const a = mixer.clipAction(model.clips[name]);
    a.play();
    a.setEffectiveWeight(0);
    a.time = (seed * model.clips[name].duration) % model.clips[name].duration;
    actions[name] = a;
  }
  const weights = { Idle: 1, Walk: 0, Run: 0 };
  let target = "Idle";
  return {
    root,
    model,
    setMotion(speed, run = false) {
      target = speed < 0.05 ? "Idle" : run && actions.Run ? "Run" : "Walk";
      if (target !== "Idle") actions[target]?.setEffectiveTimeScale(speed / (model.speed[target] || 1));
    },
    update(dt) {
      const k = Math.min(1, dt / FADE);
      for (const name of Object.keys(actions)) {
        weights[name] += ((name === target ? 1 : 0) - weights[name]) * k;
        actions[name].setEffectiveWeight(weights[name]);
      }
      mixer.update(dt);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
}

/**
 * Light for the figures only: the city's own materials bake their lighting
 * and ignore scene lights. Follows day and night.
 */
export function PeopleLights() {
  const hemi = useRef(null);
  const sun = useRef(null);
  useFrame(() => {
    const day = envUniforms.uDay.value;
    if (hemi.current) {
      hemi.current.intensity = 1.3 + day * 1.5;
      hemi.current.color.setRGB(0.62 + day * 0.38, 0.66 + day * 0.34, 0.9 + day * 0.1);
    }
    if (sun.current) sun.current.intensity = 0.5 + day * 1.7;
  });
  return (
    <>
      <hemisphereLight ref={hemi} groundColor="#3a3340" />
      <directionalLight ref={sun} position={[0.45, 0.8, 0.35]} color="#fff1dc" />
    </>
  );
}

const REASSIGN = 0.4; // seconds between choosing which walkers get a figure

/** People pacing the ground streets, one stream per link (see engine/pedestrians.js). */
export function Pedestrians({ max, figures }) {
  const { world, buildingById, nodeById } = useWorldData();
  const reducedMotion = usePrefersReducedMotion();
  const camera = useThree((s) => s.camera);
  const models = usePeopleModels();

  const walkers = useMemo(() => {
    const page = (id) => {
      const b = buildingById.get(id);
      return b ? nodeById.get(b.pageId) : null;
    };
    const broken = (id) => {
      const n = page(id);
      return Boolean(n && (n.statusCode === null || n.statusCode >= 400));
    };
    const list = planWalkers(world, {
      max,
      weightOf: (road) =>
        Math.max(page(road.toBuildingId)?.importance ?? 0, page(road.fromBuildingId)?.importance ?? 0),
      brokenEnd: (road) => (broken(road.toBuildingId) ? "end" : broken(road.fromBuildingId) ? "start" : null),
    });
    // Women and men take turns: the crowd is half and half.
    list.forEach((w, i) => (w.model = i % PEOPLE_MODELS.length));
    return list;
  }, [world, buildingById, nodeById, max]);

  // A fixed pool of figures per model; the nearest walkers borrow them.
  const group = useRef(null);
  const pool = useMemo(() => {
    if (!models) return [];
    const per = Math.max(1, Math.ceil(figures / models.length));
    const slots = [];
    models.forEach((model, m) => {
      for (let k = 0; k < per; k++) {
        const person = createPerson(model, { seed: (k * 0.37 + m * 0.11) % 1 });
        person.root.visible = false;
        slots.push({ person, model: m, walker: null });
      }
    });
    return slots;
  }, [models, figures]);

  useEffect(() => {
    const g = group.current;
    if (!g) return;
    for (const s of pool) g.add(s.person.root);
    return () => {
      for (const s of pool) {
        g.remove(s.person.root);
        s.person.dispose();
      }
    };
  }, [pool]);

  const timer = useRef(REASSIGN);
  useFrame((_, rawDelta) => {
    const dt = reducedMotion ? 0 : Math.min(rawDelta, 0.1);
    for (const w of walkers) stepWalker(w, dt);
    if (pool.length === 0) return;

    timer.current += rawDelta;
    if (timer.current >= REASSIGN) {
      timer.current = 0;
      assign(pool, walkers, camera.position);
    }
    for (const s of pool) {
      const w = s.walker;
      if (!w) continue;
      const root = s.person.root;
      root.position.set(w.x, 0.06, w.z);
      root.rotation.y = w.yaw;
      s.person.setMotion(w.wait > 0 ? 0 : w.speed);
      s.person.update(reducedMotion ? 0 : rawDelta);
    }
  });

  return <group ref={group} />;
}

/** Give each model's figures to the walkers of that model nearest the camera. */
function assign(pool, walkers, eye) {
  const byModel = new Map();
  for (const s of pool) {
    if (!byModel.has(s.model)) byModel.set(s.model, []);
    byModel.get(s.model).push(s);
  }
  const wanted = new Set();
  const sorted = walkers
    .map((w) => ({ w, d: (w.x - eye.x) ** 2 + (w.z - eye.z) ** 2 }))
    .sort((a, b) => a.d - b.d);
  const room = new Map([...byModel].map(([m, slots]) => [m, slots.length]));
  for (const { w } of sorted) {
    const left = room.get(w.model) ?? 0;
    if (left <= 0) continue;
    room.set(w.model, left - 1);
    wanted.add(w);
  }
  // Keep figures that still belong to a wanted walker; hand the rest out.
  for (const [m, slots] of byModel) {
    const free = [];
    for (const s of slots) {
      if (s.walker && wanted.has(s.walker)) wanted.delete(s.walker);
      else free.push(s);
    }
    for (const w of [...wanted].filter((x) => x.model === m)) {
      const s = free.pop();
      if (!s) break;
      s.walker = w;
      wanted.delete(w);
    }
    for (const s of free) s.walker = null;
    for (const s of slots) s.person.root.visible = Boolean(s.walker);
  }
}
