/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { palette } from "@/config/theme";
import { usePrefersReducedMotion } from "@/hooks/use-media-query";

import { createRng, hashString } from "../engine/random.js";
import { squareSpot } from "../engine/plaza.js";
import { useWorldData } from "../world-context";

import { envUniforms } from "./environment";

/**
 * Small moving things that make the city feel alive: smoke over pages that
 * answer with an error, and a fountain with flags on the main square.
 */

/** Advances a shared clock unless the viewer prefers reduced motion. */
function useTicker(material) {
  const reducedMotion = usePrefersReducedMotion();
  useFrame((_, delta) => {
    if (!reducedMotion) material.uniforms.uTime.value += Math.min(delta, 0.1);
  });
}

// ── Smoke over broken pages ──────────────────────────────────────────────────

const PUFFS = 26;

function createSmokeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDay: envUniforms.uDay,
      uPixel: { value: 1 },
      uEmber: { value: new THREE.Color(palette.danger) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aPuff; // x seed, y phase, z column height scale, w size scale
      uniform float uTime;
      uniform float uPixel;
      varying float vLife;
      varying float vSeed;
      void main() {
        float t = fract(uTime * 0.16 + aPuff.y);
        vLife = t;
        vSeed = aPuff.x;
        vec3 p = position;
        float rise = t * 7.0 * aPuff.z;
        p.y += rise;
        // Drift with the wind, curling as it rises.
        p.x += rise * 0.35 + sin(t * 6.0 + aPuff.x * 6.28) * 0.35 * t;
        p.z += cos(t * 5.0 + aPuff.x * 9.0) * 0.3 * t;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = (1.3 + t * 4.4) * aPuff.w;
        gl_PointSize = size * uPixel * 300.0 / max(1.0, -mv.z);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDay;
      uniform vec3 uEmber;
      varying float vLife;
      varying float vSeed;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float soft = pow(smoothstep(0.5, 0.0, d), 1.6);
        float fade = smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
        vec3 night = mix(vec3(0.36, 0.37, 0.42), uEmber * 0.8, (1.0 - vLife) * (1.0 - vLife) * 0.45);
        vec3 day = vec3(0.42, 0.43, 0.46);
        vec3 col = mix(night, day, uDay) * (0.85 + 0.3 * vSeed);
        gl_FragColor = vec4(col, soft * fade * 0.6);
      }
    `,
  });
}

/** A column of smoke over every page that answers with an error (or not at all). */
export function Smoke() {
  const { world, nodeById } = useWorldData();
  const material = useMemo(() => createSmokeMaterial(), []);
  useEffect(() => () => material.dispose(), [material]);
  useTicker(material);
  useFrame(({ gl }) => {
    material.uniforms.uPixel.value = gl.getPixelRatio();
  });

  const geometry = useMemo(() => {
    const broken = world.buildings.filter((b) => {
      const n = nodeById.get(b.pageId);
      return n && (n.statusCode === null || n.statusCode >= 400);
    });
    if (broken.length === 0) return null;
    const pos = new Float32Array(broken.length * PUFFS * 3);
    const puff = new Float32Array(broken.length * PUFFS * 4);
    broken.forEach((b, i) => {
      const rng = createRng(hashString(b.id));
      for (let k = 0; k < PUFFS; k++) {
        const j = i * PUFFS + k;
        pos.set(
          [
            b.position[0] + (rng() - 0.5) * b.size[0] * 0.3,
            b.size[1] + 0.2,
            b.position[2] + (rng() - 0.5) * b.size[2] * 0.3,
          ],
          j * 3,
        );
        puff.set([rng(), k / PUFFS + rng() * 0.04, 0.8 + rng() * 0.5, 0.8 + rng() * 0.5], j * 4);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPuff", new THREE.BufferAttribute(puff, 4));
    g.computeBoundingSphere();
    g.boundingSphere.radius += 12;
    return g;
  }, [world, nodeById]);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  if (!geometry) return null;
  return <points geometry={geometry} material={material} raycast={() => null} renderOrder={3} />;
}

// ── Fountain ─────────────────────────────────────────────────────────────────

const DROPS = 260;

function createWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uDay: envUniforms.uDay, uPixel: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aDrop; // x angle, y phase, z strength
      uniform float uTime;
      uniform float uPixel;
      varying float vLife;
      void main() {
        float t = fract(uTime * 0.9 + aDrop.y);
        vLife = t;
        float reach = 0.75 * aDrop.z * t;
        float y = 1.12 + 1.55 * aDrop.z * t - 2.4 * t * t;
        vec3 p = vec3(cos(aDrop.x) * reach, max(y, 0.3), sin(aDrop.x) * reach);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 0.09 * uPixel * 300.0 / max(1.0, -mv.z);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDay;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        vec3 col = mix(vec3(0.55, 0.9, 1.0), vec3(0.85, 0.95, 1.0), uDay);
        gl_FragColor = vec4(col, smoothstep(0.5, 0.1, d) * (1.0 - vLife * 0.5) * 0.85);
      }
    `,
  });
}

function createPoolMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 }, uDay: envUniforms.uDay },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDay;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        // Rings spreading from where the jets land, plus a slow shimmer.
        float ring = sin(r * 26.0 - uTime * 5.0) * 0.5 + 0.5;
        float shimmer = sin(vUv.x * 9.0 + uTime * 1.3) * sin(vUv.y * 11.0 - uTime * 1.1);
        vec3 deep = mix(vec3(0.03, 0.18, 0.3), vec3(0.18, 0.45, 0.6), uDay);
        vec3 glow = mix(vec3(0.2, 0.75, 0.95), vec3(0.75, 0.9, 1.0), uDay);
        vec3 col = deep + glow * (ring * 0.18 + shimmer * 0.06) * smoothstep(1.0, 0.2, r);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });
}

function Fountain({ at }) {
  const water = useMemo(() => createWaterMaterial(), []);
  const pool = useMemo(() => createPoolMaterial(), []);
  const stone = useMemo(() => new THREE.MeshLambertMaterial({ color: "#a9a49b" }), []);
  useEffect(() => () => [water, pool, stone].forEach((m) => m.dispose()), [water, pool, stone]);
  useTicker(water);
  useFrame((_, delta) => {
    pool.uniforms.uTime.value += Math.min(delta, 0.1);
  });
  useFrame(({ gl }) => {
    water.uniforms.uPixel.value = gl.getPixelRatio();
  });
  const drops = useMemo(() => {
    const rng = createRng(7);
    const a = new Float32Array(DROPS * 3);
    for (let i = 0; i < DROPS; i++)
      a.set([(i / DROPS) * Math.PI * 2 * 7.13, rng(), 0.85 + rng() * 0.3], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
    g.setAttribute("aDrop", new THREE.BufferAttribute(a, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
    return g;
  }, []);
  useEffect(() => () => drops.dispose(), [drops]);

  return (
    <group position={[at[0], 0.03, at[1]]}>
      {/* basin */}
      <mesh material={stone} position-y={0.17} raycast={() => null}>
        <cylinderGeometry args={[1.15, 1.22, 0.34, 40, 1, true]} />
      </mesh>
      <mesh material={stone} position-y={0.34} rotation-x={-Math.PI / 2} raycast={() => null}>
        <ringGeometry args={[1.0, 1.15, 40]} />
      </mesh>
      <mesh material={pool} position-y={0.27} rotation-x={-Math.PI / 2} raycast={() => null}>
        <circleGeometry args={[1.0, 40]} />
      </mesh>
      {/* column and bowl */}
      <mesh material={stone} position-y={0.6} raycast={() => null}>
        <cylinderGeometry args={[0.1, 0.16, 0.7, 12]} />
      </mesh>
      <mesh material={stone} position-y={0.98} raycast={() => null}>
        <cylinderGeometry args={[0.42, 0.12, 0.16, 20]} />
      </mesh>
      <points geometry={drops} material={water} raycast={() => null} renderOrder={4} />
    </group>
  );
}

// ── Flags ────────────────────────────────────────────────────────────────────

const FLAG_COLORS = [palette.electric500, palette.cyan400, palette.violet400];

function createFlagMaterial(color, phase) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDay: envUniforms.uDay,
      uColor: { value: new THREE.Color(color) },
      uPhase: { value: phase },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      varying float vShade;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float x = uv.x; // 0 at the pole, 1 at the free end
        float w = uTime * 4.2 + uPhase;
        float wave = sin(x * 6.0 - w) * 0.16 + sin(x * 11.0 - w * 1.7 + p.y * 2.0) * 0.05;
        p.z += wave * x;
        p.y -= x * x * 0.08 * (0.6 + 0.4 * sin(w * 0.5));
        vShade = 0.72 + 0.28 * cos(x * 6.0 - w);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uDay;
      varying float vShade;
      varying vec2 vUv;
      void main() {
        // A white band across the middle, the SiteWorld colours above and below.
        float band = step(0.4, vUv.y) * step(vUv.y, 0.6);
        vec3 col = mix(uColor, vec3(0.95), band) * vShade;
        col *= mix(0.62, 1.0, uDay);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function Flag({ at, facing, index }) {
  const material = useMemo(
    () => createFlagMaterial(FLAG_COLORS[index % FLAG_COLORS.length], index * 1.7),
    [index],
  );
  const pole = useMemo(() => new THREE.MeshLambertMaterial({ color: "#d6d9de" }), []);
  useEffect(() => () => [material, pole].forEach((m) => m.dispose()), [material, pole]);
  useTicker(material);
  const cloth = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.25, 0.78, 16, 6);
    g.translate(0.625, 0, 0);
    return g;
  }, []);
  useEffect(() => () => cloth.dispose(), [cloth]);
  return (
    <group position={[at[0], 0.03, at[1]]} rotation-y={facing}>
      <mesh material={pole} position-y={1.75} raycast={() => null}>
        <cylinderGeometry args={[0.035, 0.05, 3.5, 8]} />
      </mesh>
      <mesh material={pole} position-y={3.52} raycast={() => null}>
        <sphereGeometry args={[0.07, 10, 8]} />
      </mesh>
      <mesh geometry={cloth} material={material} position={[0.04, 3.05, 0]} raycast={() => null} />
    </group>
  );
}

/** The main square: a fountain and three flags in the wind. */
export function SquareDecor() {
  const { world, graph } = useWorldData();
  const spot = useMemo(() => {
    const root = world.buildings.find((b) => b.pageId === graph.rootPageId);
    return squareSpot(world, root?.door?.facing ?? null);
  }, [world, graph]);
  if (!spot) return null;
  return (
    <group>
      <Fountain at={spot.fountain} />
      {spot.flags.map((f, i) => (
        <Flag key={i} at={f.at} facing={f.facing} index={i} />
      ))}
    </group>
  );
}
