/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { palette } from "@/config/theme";

import { useUiStore } from "@/stores/ui-store";

import { squareSpot } from "../engine/plaza.js";
import { SIDEWALK } from "../engine/street-layout.js";
import { useWorldData } from "../world-context";

import { withEnv } from "./environment";

/**
 * Physical streets of the street layout: asphalt with lane markings,
 * raised sidewalks, the paved central plaza and street lamps. One merged
 * mesh per surface type — streets are static, so nothing updates per frame.
 */
export function Streets() {
  const { world } = useWorldData();
  const { asphalt, sidewalk } = useMemo(() => buildStreetGeometry(world.streets), [world]);
  const asphaltMaterial = useMemo(() => withEnv(createAsphaltMaterial()), []);
  const sidewalkMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(palette.night700).multiplyScalar(0.9),
        side: THREE.DoubleSide,
        transparent: true,
      }),
    [],
  );
  const plazaRadius = world.plaza?.radius ?? 1;
  const plazaMaterial = useMemo(() => withEnv(createPlazaMaterial(plazaRadius)), [plazaRadius]);
  const day = useUiStore((s) => s.isDay);
  const underground = useUiStore((s) => s.layers.underground);
  useEffect(() => {
    sidewalkMaterial.color.set(day ? "#c9cfd6" : palette.night700);
    if (!day) sidewalkMaterial.color.multiplyScalar(0.9);
    sidewalkMaterial.opacity = underground ? 0.3 : 1;
  }, [day, underground, sidewalkMaterial]);

  useEffect(() => () => [asphalt, sidewalk].forEach((g) => g.dispose()), [asphalt, sidewalk]);
  useEffect(
    () => () => [asphaltMaterial, sidewalkMaterial, plazaMaterial].forEach((m) => m.dispose()),
    [asphaltMaterial, sidewalkMaterial, plazaMaterial],
  );

  return (
    <group>
      <mesh geometry={sidewalk} material={sidewalkMaterial} raycast={() => null} />
      <mesh geometry={asphalt} material={asphaltMaterial} raycast={() => null} renderOrder={1} />
      {world.plaza ? (
        <mesh
          rotation-x={-Math.PI / 2}
          position-y={0.03}
          material={plazaMaterial}
          raycast={() => null}
          renderOrder={1}
        >
          <circleGeometry args={[world.plaza.radius, 96]} />
        </mesh>
      ) : null}
      {world.parks?.length ? (
        <Parks
          parks={world.parks}
          day={day}
          underground={underground}
          fountainPark={world.plaza ? null : squareSpot(world)?.parkIndex}
        />
      ) : null}
      <StreetLamps />
    </group>
  );
}

function StreetLamps() {
  const { world } = useWorldData();
  const poles = useRef(null);
  const heads = useRef(null);
  const pools = useRef(null);
  const count = world.lamps.length;
  const poolMaterial = useMemo(() => createLightPoolMaterial(), []);
  const poolGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  useEffect(() => () => poolMaterial.dispose(), [poolMaterial]);
  useEffect(() => () => poolGeometry.dispose(), [poolGeometry]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    world.lamps.forEach(([x, z], i) => {
      poles.current?.setMatrixAt(i, m.makeTranslation(x, 0.9, z));
      heads.current?.setMatrixAt(i, m.makeTranslation(x, 1.85, z));
      pools.current?.setMatrixAt(
        i,
        m.compose(new THREE.Vector3(x, 0.07, z), new THREE.Quaternion(), new THREE.Vector3(4.5, 1, 4.5)),
      );
    });
    for (const ref of [poles, heads, pools]) {
      if (!ref.current) continue;
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
    }
  }, [world]);

  if (count === 0) return null;
  return (
    <group>
      <instancedMesh
        ref={pools}
        args={[poolGeometry, poolMaterial, count]}
        raycast={() => null}
        renderOrder={2}
      />
      <instancedMesh ref={poles} args={[undefined, undefined, count]} raycast={() => null}>
        <boxGeometry args={[0.07, 1.8, 0.07]} />
        <meshBasicMaterial color={palette.night600} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, count]} raycast={() => null}>
        <boxGeometry args={[0.3, 0.1, 0.3]} />
        <meshBasicMaterial color="#ffe2b3" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/**
 * Asphalt quads carry (along, across) coordinates for lane markings;
 * sidewalks are raised strips on both sides of every street.
 */
function buildStreetGeometry(streets) {
  const asphalt = { pos: [], uv: [], major: [], idx: [] };
  const sidewalk = { pos: [], idx: [] };

  const quad = (target, corners, y, uvs) => {
    const base = target.pos.length / 3;
    for (const [x, z] of corners) target.pos.push(x, y, z);
    if (uvs) for (const uv of uvs) target.uv.push(...uv);
    target.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };

  for (const s of streets) {
    const dx = s.end[0] - s.start[0];
    const dz = s.end[1] - s.start[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.1) continue;
    const ux = dx / len;
    const uz = dz / len;
    const nx = -uz;
    const nz = ux;
    const half = s.width / 2;
    const at = (t, off) => [s.start[0] + ux * t + nx * off, s.start[1] + uz * t + nz * off];
    quad(asphalt, [at(0, -half), at(len, -half), at(len, half), at(0, half)], 0.04, [
      [0, 0],
      [len, 0],
      [len, 1],
      [0, 1],
    ]);
    asphalt.major.push(...Array(4).fill(s.kind === "boulevard" ? 1 : 0));
    for (const side of [-1, 1]) {
      const a = half * side;
      const b = (half + SIDEWALK) * side;
      const [o0, o1] = side < 0 ? [b, a] : [a, b];
      quad(sidewalk, [at(0, o0), at(len, o0), at(len, o1), at(0, o1)], 0.06);
    }
  }

  const toGeometry = (data, withUv) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(data.pos, 3));
    if (withUv) {
      g.setAttribute("aLane", new THREE.Float32BufferAttribute(data.uv, 2));
      g.setAttribute("aMajor", new THREE.Float32BufferAttribute(data.major, 1));
    }
    g.setIndex(data.idx);
    g.computeBoundingSphere();
    return g;
  };
  return { asphalt: toGeometry(asphalt, true), sidewalk: toGeometry(sidewalk, false) };
}

function createAsphaltMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uBase: { value: new THREE.Color("#0b1328") },
        uLine: { value: new THREE.Color(palette.ink200) },
        uEdge: { value: new THREE.Color(palette.cyan400) },
        uBoulevard: { value: new THREE.Color("#ffc46b") },
        uDay: { value: 0 },
        uGhost: { value: 0 },
      },
    ]),
    vertexShader: /* glsl */ `
      attribute vec2 aLane;
      attribute float aMajor;
      varying vec2 vLane;
      varying float vMajor;
      #include <fog_pars_vertex>
      void main() {
        vLane = aLane;
        vMajor = aMajor;
        vec4 mvPosition = viewMatrix * modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uLine;
      uniform vec3 uEdge;
      uniform vec3 uBoulevard;
      uniform float uDay;
      uniform float uGhost;
      varying vec2 vLane;
      varying float vMajor;
      #include <fog_pars_fragment>
      void main() {
        float across = vLane.y;
        float aa = fwidth(across) * 1.5;
        float center = 1.0 - smoothstep(0.012, 0.012 + aa, abs(across - 0.5));
        float dash = step(0.5, fract(vLane.x / 1.6));
        float edge = 1.0 - smoothstep(0.02, 0.02 + aa, min(across, 1.0 - across));
        // Boulevards (streets carrying the navigation menu): solid double centre line, lane dashes.
        float dbl = (1.0 - smoothstep(0.012, 0.012 + aa, abs(abs(across - 0.5) - 0.035)));
        float lanes = (1.0 - smoothstep(0.01, 0.01 + aa, abs(abs(across - 0.5) - 0.25))) * dash;
        vec3 base = mix(uBase, vec3(0.30, 0.32, 0.36), uDay);
        vec3 line = mix(uLine, vec3(0.95), uDay);
        vec3 color = base + line * center * dash * 0.35 * (1.0 - vMajor) + uEdge * edge * mix(0.18, 0.08, uDay);
        color += vMajor * (uBoulevard * dbl * 0.35 + line * lanes * 0.18);
        gl_FragColor = vec4(color, 1.0 - 0.7 * uGhost);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

function createPlazaMaterial(radius) {
  return new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uRadius: { value: radius },
        uBase: { value: new THREE.Color("#101b38") },
        uTile: { value: new THREE.Color(palette.night600) },
        uGlow: { value: new THREE.Color(palette.electric500) },
        uDay: { value: 0 },
        uGhost: { value: 0 },
      },
    ]),
    vertexShader: /* glsl */ `
      varying vec2 vP;
      #include <fog_pars_vertex>
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vP = world.xz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRadius;
      uniform vec3 uBase;
      uniform vec3 uTile;
      uniform vec3 uGlow;
      uniform float uDay;
      uniform float uGhost;
      varying vec2 vP;
      #include <fog_pars_fragment>
      void main() {
        float r = length(vP);
        float a = atan(vP.y, vP.x);
        // Distance (world units) to the nearest ring / spoke joint line.
        float gr = abs(fract(r / 1.6 - 0.5) - 0.5) * 1.6;
        float gs = abs(fract(a * r / 1.6 - 0.5) - 0.5) * 1.6;
        float rings = 1.0 - smoothstep(0.03, 0.03 + fwidth(r) * 1.5, gr);
        float spokes = 1.0 - smoothstep(0.03, 0.03 + fwidth(a * r) * 1.5, gs);
        float rim = smoothstep(uRadius - 0.35, uRadius - 0.1, r);
        vec3 color = uBase + uTile * max(rings, spokes * step(2.0, r)) * 0.35 + uGlow * rim * 0.35;
        color += uGlow * 0.06 * (1.0 - smoothstep(0.0, uRadius, r));
        color = mix(color, vec3(0.78, 0.8, 0.83) - uTile * max(rings, spokes) * 0.15, uDay);
        gl_FragColor = vec4(color, 1.0 - 0.7 * uGhost);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

/** Warm pool of light on the ground under each lamp. */
function createLightPoolMaterial() {
  return withEnv(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color("#ffcf8a") }, uDay: { value: 0 }, uGhost: { value: 0 } },
      vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
      fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uDay;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = pow(1.0 - smoothstep(0.0, 1.0, d), 2.0) * 0.16 * (1.0 - uDay);
        gl_FragColor = vec4(uColor, a);
      }
    `,
    }),
  );
}

/**
 * Park blocks of the metropolis: city blocks no district needed (the city's
 * real spare capacity), drawn as a lawn with rows of trees.
 */
function Parks({ parks, day, underground, fountainPark = null }) {
  const trees = useRef(null);
  const lawns = useRef(null);
  const treeCount = parks.length * 9;
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    parks.forEach((park, i) => {
      lawns.current?.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(park.center[0], 0.08, park.center[1]),
          new THREE.Quaternion(),
          new THREE.Vector3(park.size - 2.4, 0.16, park.size - 2.4),
        ),
      );
      for (let k = 0; k < 9; k++) {
        const x = park.center[0] + ((k % 3) - 1) * (park.size / 3.4);
        const z = park.center[1] + (Math.floor(k / 3) - 1) * (park.size / 3.4);
        // The middle tree of the fountain's park makes way for it.
        const h = i === fountainPark && k === 4 ? 0.0001 : 1.6 + ((i * 7 + k * 3) % 5) * 0.25;
        trees.current?.setMatrixAt(
          i * 9 + k,
          m.compose(
            new THREE.Vector3(x, h / 2 + 0.16, z),
            new THREE.Quaternion(),
            new THREE.Vector3(h < 0.01 ? 0.0001 : 1.5, h, h < 0.01 ? 0.0001 : 1.5),
          ),
        );
      }
    });
    for (const ref of [trees, lawns]) {
      if (!ref.current) continue;
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
    }
  }, [parks, fountainPark]);
  return (
    <group>
      <instancedMesh ref={lawns} args={[undefined, undefined, parks.length]} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial color={day ? "#7fae7c" : "#0d2a2c"} transparent opacity={underground ? 0.3 : 1} />
      </instancedMesh>
      <instancedMesh ref={trees} args={[undefined, undefined, treeCount]} raycast={() => null}>
        <coneGeometry args={[0.5, 1, 7]} />
        <meshBasicMaterial color={day ? "#3f7d4f" : "#1c5b52"} transparent opacity={underground ? 0.3 : 1} />
      </instancedMesh>
    </group>
  );
}
