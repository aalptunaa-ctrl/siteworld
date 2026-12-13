/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame } from "@react-three/fiber";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { palette } from "@/config/theme";
import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { useT } from "@/i18n/ui";
import { thumbnailApi } from "@/services/content-api";
import { useWorldStore } from "@/stores/world-store";

import { bandColors } from "../encoding.js";
import { linkPulses, trafficFlows } from "../engine/city-intel.js";
import { makeTextTexture } from "../explorer/text-texture.js";
import { useWorldData } from "../world-context";

import { withEnv } from "./environment";

/**
 * Data layers drawn on top of the city. Each one maps a specific piece of
 * crawler or analysis data to geometry (see engine/city-intel.js):
 *
 * - TransitHubs        pages with the most incoming links
 * - ConstructionSites  scaffolding on important pages with fixable findings
 * - Underground        HTML weight (pile depth) and server response (colour)
 * - FlowPackets        link direction pulses, or measured traffic when connected
 * - Outskirts          canal, island and one-way bridges for unlinked pages
 * - RoadBarriers       barriers where a road leads to a broken page
 *
 * Everything is instanced: one draw call per element type.
 */

const AMBER = "#f5a524";
const up = new THREE.Vector3(0, 1, 0);

function useInstances(ref, count, fill, deps) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh || count === 0) return;
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      fill(i, m);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callers pass their data deps.
  }, deps);
}

const compose = (m, [x, y, z], [sx, sy, sz], rotationY = 0) =>
  m.compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(up, rotationY),
    new THREE.Vector3(sx, sy, sz),
  );

// ── Transit hubs ─────────────────────────────────────────────────────────────

/** Station canopy and platform ring in front of each hub's entrance. */
export function TransitHubs() {
  const { world } = useWorldData();
  const hubs = world.hubs ?? [];
  const rings = useRef(null);
  const canopies = useRef(null);
  const pylons = useRef(null);
  const max = Math.max(1, ...hubs.map((h) => h.inDegree));
  const scaleOf = (h) => 0.8 + 0.5 * Math.sqrt(h.inDegree / max);
  useInstances(
    rings,
    hubs.length,
    (i, m) => {
      const h = hubs[i];
      const s = 1.6 * scaleOf(h);
      compose(m, [h.position[0], 0.1, h.position[1]], [s, 1, s]);
    },
    [hubs],
  );
  useInstances(
    canopies,
    hubs.length,
    (i, m) => {
      const h = hubs[i];
      const s = scaleOf(h);
      compose(m, [h.position[0], 2.6, h.position[1]], [2.4 * s, 0.14, 2.4 * s]);
    },
    [hubs],
  );
  useInstances(
    pylons,
    hubs.length,
    (i, m) => {
      const h = hubs[i];
      compose(m, [h.position[0], 1.3, h.position[1]], [0.18, 2.6, 0.18]);
    },
    [hubs],
  );
  const ringGeometry = useMemo(() => new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), []);
  useEffect(() => () => ringGeometry.dispose(), [ringGeometry]);
  if (hubs.length === 0) return null;
  return (
    <group>
      <instancedMesh ref={rings} args={[ringGeometry, undefined, hubs.length]} raycast={() => null}>
        <meshBasicMaterial color={palette.cyan400} toneMapped={false} transparent opacity={0.85} />
      </instancedMesh>
      <instancedMesh ref={canopies} args={[undefined, undefined, hubs.length]} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial color="#9fd8ff" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={pylons} args={[undefined, undefined, hubs.length]} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial color={palette.night600} />
      </instancedMesh>
    </group>
  );
}

// ── Construction sites (improvement opportunities) ───────────────────────────

/**
 * Scaffolding wraps the lower part of the building's main body — taller for
 * more fixable findings; the top five opportunities also get a tower crane.
 */
export function ConstructionSites() {
  const { world, buildingById } = useWorldData();
  const sites = useMemo(
    () =>
      (world.opportunities ?? [])
        .map((o) => ({ ...o, building: buildingById.get(o.buildingId) }))
        .filter((o) => o.building),
    [world, buildingById],
  );
  const cranes = sites.filter((s) => s.crane);
  const scaffold = useRef(null);
  const masts = useRef(null);
  const jibs = useRef(null);
  const material = useMemo(() => withEnv(createScaffoldMaterial()), []);
  useEffect(() => () => material.dispose(), [material]);

  const bodyOf = (b) => b.blocks.find((x) => x.role === "body" || x.windows) ?? b.blocks[0];
  const local = (b, [ox, oy, oz]) => {
    const v = new THREE.Vector3(ox, oy, oz).applyAxisAngle(up, b.rotationY);
    return [b.position[0] + v.x, oy, b.position[2] + v.z];
  };
  useInstances(
    scaffold,
    sites.length,
    (i, m) => {
      const { building: b, fixes } = sites[i];
      const body = bodyOf(b);
      // Taller for more fixes, but never hides the building: at most half its height or 22 units.
      const h = Math.max(2, Math.min(b.size[1] * 0.5, 4 + 2.5 * fixes, 22));
      const [x, , z] = local(b, [body.offset[0], 0, body.offset[2]]);
      compose(m, [x, h / 2, z], [body.size[0] + 0.5, h, body.size[2] + 0.5], b.rotationY);
    },
    [sites],
  );
  useInstances(
    masts,
    cranes.length,
    (i, m) => {
      const b = cranes[i].building;
      const body = bodyOf(b);
      const h = b.size[1] + 7;
      const [x, , z] = local(b, [
        body.offset[0] + body.size[0] / 2 + 1.2,
        0,
        body.offset[2] - body.size[2] / 2,
      ]);
      compose(m, [x, h / 2, z], [0.32, h, 0.32], b.rotationY);
    },
    [cranes],
  );
  useInstances(
    jibs,
    cranes.length,
    (i, m) => {
      const b = cranes[i].building;
      const body = bodyOf(b);
      const h = b.size[1] + 7;
      const [x, , z] = local(b, [
        body.offset[0] + body.size[0] / 2 + 1.2 - 3,
        0,
        body.offset[2] - body.size[2] / 2,
      ]);
      compose(m, [x, h - 0.4, z], [9, 0.3, 0.3], b.rotationY);
    },
    [cranes],
  );

  if (sites.length === 0) return null;
  return (
    <group>
      <instancedMesh
        ref={scaffold}
        args={[undefined, material, sites.length]}
        raycast={() => null}
        renderOrder={3}
      >
        <boxGeometry />
      </instancedMesh>
      {cranes.length ? (
        <>
          <instancedMesh ref={masts} args={[undefined, undefined, cranes.length]} raycast={() => null}>
            <boxGeometry />
            <meshBasicMaterial color={AMBER} />
          </instancedMesh>
          <instancedMesh ref={jibs} args={[undefined, undefined, cranes.length]} raycast={() => null}>
            <boxGeometry />
            <meshBasicMaterial color={AMBER} />
          </instancedMesh>
        </>
      ) : null}
    </group>
  );
}

/** Scaffold lattice: amber poles and ledgers on a see-through box. */
function createScaffoldMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(AMBER) }, uDay: { value: 0 }, uGhost: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vLocal;
      varying vec3 vScale;
      varying vec3 vNormalL;
      void main() {
        vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLocal = position * vScale;
        vNormalL = normal;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uDay;
      varying vec3 vLocal;
      varying vec3 vScale;
      varying vec3 vNormalL;
      float line(float v, float spacing, float w) {
        float g = abs(fract(v / spacing - 0.5) - 0.5) * spacing;
        return 1.0 - smoothstep(w, w + fwidth(v) * 1.5, g);
      }
      void main() {
        if (abs(vNormalL.y) > 0.5) discard; // open top and bottom
        float u = abs(vNormalL.x) > 0.5 ? vLocal.z : vLocal.x;
        float y = vLocal.y + vScale.y * 0.5;
        float a = max(line(u, 1.6, 0.05), line(y, 1.2, 0.05));
        a = max(a, 0.5 * line(u + y, 2.4, 0.03)); // diagonal braces
        if (a < 0.02) discard;
        vec3 col = uColor * mix(1.15, 0.85, uDay);
        gl_FragColor = vec4(col, a * 0.65);
      }
    `,
  });
}

// ── Underground infrastructure ───────────────────────────────────────────────

const PILE_COLORS = {
  good: bandColors.good,
  fair: bandColors.fair,
  poor: bandColors.poor,
  failed: "#7a1d2c",
  unknown: palette.unknown,
};

/**
 * Foundation piles (depth = HTML transfer size, colour = server response
 * time) and service lines from every pile to the origin core under the
 * landmark. Shown when the Infrastructure layer is on; the city above turns
 * see-through.
 */
export function Underground() {
  const { world } = useWorldData();
  const infra = world.infrastructure;
  const piles = useRef(null);
  const count = infra?.piles.length ?? 0;
  useInstances(
    piles,
    count,
    (i, m) => {
      const p = infra.piles[i];
      compose(m, [p.position[0], -p.depth / 2, p.position[1]], [p.width, p.depth, p.width]);
    },
    [infra],
  );
  useLayoutEffect(() => {
    const mesh = piles.current;
    if (!mesh) return;
    const c = new THREE.Color();
    infra.piles.forEach((p, i) => mesh.setColorAt(i, c.set(PILE_COLORS[p.band])));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [infra]);

  const lines = useMemo(() => {
    if (!infra) return null;
    const [cx, cy, cz] = infra.core.position;
    const pos = [];
    const col = [];
    const c = new THREE.Color();
    for (const p of infra.piles) {
      pos.push(p.position[0], -p.depth, p.position[1], cx, cy + 1.5, cz);
      c.set(PILE_COLORS[p.band]);
      col.push(c.r, c.g, c.b, c.r * 0.5, c.g * 0.5, c.b * 0.5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, [infra]);
  useEffect(() => () => lines?.dispose(), [lines]);

  if (!infra || count === 0) return null;
  return (
    <group>
      <instancedMesh ref={piles} args={[undefined, undefined, count]} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <lineSegments geometry={lines} raycast={() => null}>
        <lineBasicMaterial vertexColors transparent opacity={0.45} toneMapped={false} />
      </lineSegments>
      <mesh position={infra.core.position} raycast={() => null}>
        <boxGeometry args={[7, 3, 7]} />
        <meshBasicMaterial color={palette.electric500} toneMapped={false} />
      </mesh>
      {/* Bedrock plane so the underground reads as a volume. */}
      <mesh rotation-x={-Math.PI / 2} position-y={infra.core.position[1] - 2} raycast={() => null}>
        <circleGeometry args={[Math.max(60, world.bounds.radius * 1.6), 64]} />
        <meshBasicMaterial color="#0a0f22" transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

// ── Flows: link pulses or measured traffic ───────────────────────────────────

const MAX_PACKETS = 4000;

/**
 * Packets moving along road paths. `kind="pulses"` shows link direction
 * (one stream per drawn road); `kind="traffic"` shows measured transitions
 * from an analytics source, density and speed by count. With no analytics
 * source there are no traffic packets — never a simulation.
 */
export function FlowPackets({ kind }) {
  const { world, graph } = useWorldData();
  const reducedMotion = usePrefersReducedMotion();
  const ref = useRef(null);
  const packets = useMemo(() => {
    const flows = kind === "traffic" ? trafficFlows(world, graph.traffic) : linkPulses(world);
    const out = [];
    for (const f of flows) {
      if (f.broken) continue;
      const road = world.roads[f.roadIndex];
      const path = road.path;
      const cum = [0];
      for (let i = 1; i < path.length; i++)
        cum.push(
          cum[i - 1] +
            Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]),
        );
      const length = cum.at(-1);
      if (length < 1) continue;
      const n = kind === "traffic" ? 1 + Math.round(f.rate * 4) : 1;
      const dirs = f.both ? [true, false] : [f.forward];
      for (const forward of dirs)
        for (let k = 0; k < n && out.length < MAX_PACKETS; k++)
          out.push({
            path,
            cum,
            length,
            forward,
            phase: (k / n + ((f.roadIndex * 0.618) % 1)) % 1,
            speed: 6 + 6 * f.rate,
            arc: road.kind === "arc",
          });
    }
    return out;
  }, [world, graph, kind]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const c = new THREE.Color();
    packets.forEach((p, i) =>
      mesh.setColorAt(i, c.set(kind === "traffic" ? "#fff3d6" : p.arc ? palette.violet400 : palette.cyan400)),
    );
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [packets, kind]);

  const time = useRef(0);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const s = useMemo(() => new THREE.Vector3(0.45, 0.45, 0.45), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    if (!reducedMotion) time.current += delta;
    packets.forEach((p, i) => {
      let t = (p.phase + (time.current * p.speed) / p.length) % 1;
      if (!p.forward) t = 1 - t;
      const d = t * p.length;
      let k = 1;
      while (k < p.cum.length - 1 && p.cum[k] < d) k++;
      const a = p.path[k - 1];
      const b = p.path[k];
      const seg = p.cum[k] - p.cum[k - 1] || 1;
      const f = (d - p.cum[k - 1]) / seg;
      v.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + 0.25, a[2] + (b[2] - a[2]) * f);
      mesh.setMatrixAt(i, m.compose(v, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (packets.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, packets.length]}
      raycast={() => null}
      frustumCulled={false}
    >
      <sphereGeometry args={[0.5, 8, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

// ── Outskirts: canal, island, bridges ────────────────────────────────────────

export function Outskirts() {
  const { world } = useWorldData();
  const o = world.outskirts;
  const water = useMemo(() => withEnv(createWaterMaterial()), []);
  useEffect(() => () => water.dispose(), [water]);
  useFrame((_, delta) => {
    water.uniforms.uTime.value += delta;
  });
  if (!o) return null;
  const { canal } = o;
  const w = canal.x1 - canal.x0;
  const d = canal.z1 - canal.z0;
  return (
    <group>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[(canal.x0 + canal.x1) / 2, 0.03, (canal.z0 + canal.z1) / 2]}
        material={water}
        raycast={() => null}
        renderOrder={1}
      >
        <planeGeometry args={[w, d]} />
      </mesh>
      {/* Quay walls */}
      {[canal.x0, canal.x1].map((x) => (
        <mesh key={x} position={[x, 0.2, (canal.z0 + canal.z1) / 2]} raycast={() => null}>
          <boxGeometry args={[0.4, 0.4, d]} />
          <meshBasicMaterial color={palette.night600} />
        </mesh>
      ))}
      {o.bridges.map((b, i) => (
        <Bridge key={i} bridge={b} />
      ))}
    </group>
  );
}

function Bridge({ bridge }) {
  const [x0, z] = bridge.start;
  const [x1] = bridge.end;
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  return (
    <group position={[cx, 0, z]}>
      <mesh position-y={0.32} raycast={() => null}>
        <boxGeometry args={[len, 0.35, bridge.width]} />
        <meshBasicMaterial color="#26304d" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 0.85, (side * bridge.width) / 2]} raycast={() => null}>
          <boxGeometry args={[len, 0.12, 0.12]} />
          <meshBasicMaterial color={palette.ink200} />
        </mesh>
      ))}
      {/* One-way arrows painted on the deck: island → city. */}
      {Array.from({ length: Math.max(1, Math.floor(len / 4)) }, (_, k) => (
        <mesh
          key={k}
          position={[len / 2 - 2 - k * 4, 0.51, 0]}
          rotation-x={-Math.PI / 2}
          rotation-z={Math.PI / 2}
          raycast={() => null}
        >
          <circleGeometry args={[0.6, 3]} />
          <meshBasicMaterial color={AMBER} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function createWaterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDay: { value: 0 }, uGhost: { value: 0 } },
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDay;
      uniform float uGhost;
      varying vec3 vWorld;
      void main() {
        float ripple = sin(vWorld.z * 0.35 + vWorld.x * 0.2 + uTime * 0.9) * 0.5 + sin(vWorld.z * 0.9 - uTime * 0.6) * 0.5;
        vec3 night = vec3(0.03, 0.07, 0.16) + vec3(0.03, 0.06, 0.1) * ripple * 0.35;
        vec3 day = vec3(0.30, 0.50, 0.68) + vec3(0.04, 0.05, 0.06) * ripple * 0.4;
        gl_FragColor = vec4(mix(night, day, uDay), 1.0 - 0.7 * uGhost);
        #include <colorspace_fragment>
      }
    `,
  });
}

// ── Broken roads ─────────────────────────────────────────────────────────────

/**
 * Road closed: a barrier at the entrance of every page that returns an
 * error and is linked to, and across ground streets that lead there.
 */
export function RoadBarriers() {
  const { world, buildingById, nodeById } = useWorldData();
  const barriers = useMemo(() => {
    const out = [];
    const broken = (id) => {
      const b = buildingById.get(id);
      const n = b && nodeById.get(b.pageId);
      return n && (n.statusCode === null || n.statusCode >= 400);
    };
    const closed = new Set();
    for (const road of world.roads) {
      if (!road.isBroken || road.path.length < 2) continue;
      for (const id of [road.fromBuildingId, road.toBuildingId]) {
        if (!broken(id) || closed.has(id)) continue;
        closed.add(id);
        const b = buildingById.get(id);
        const step = b.door?.step;
        if (!step) continue;
        const [fx, fz] = b.door.facing;
        out.push({ position: [step[0], 0.05, step[1]], angle: Math.atan2(fx, fz) });
      }
      if (road.kind !== "street") continue;
      const atStart = broken(road.fromBuildingId) && !broken(road.toBuildingId);
      const path = atStart ? [...road.path].reverse() : road.path;
      const k = Math.max(1, Math.floor(path.length * 0.8));
      const a = path[k - 1];
      const b = path[k];
      out.push({ position: [b[0], b[1], b[2]], angle: Math.atan2(b[0] - a[0], b[2] - a[2]) });
    }
    return out;
  }, [world, buildingById, nodeById]);
  const ref = useRef(null);
  useInstances(
    ref,
    barriers.length,
    (i, m) => {
      const { position, angle } = barriers[i];
      compose(m, [position[0], position[1] + 0.35, position[2]], [1.6, 0.5, 0.22], angle + Math.PI / 2);
    },
    [barriers],
  );
  if (barriers.length === 0) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, barriers.length]} raycast={() => null}>
      <boxGeometry />
      <meshBasicMaterial color={palette.danger} toneMapped={false} />
    </instancedMesh>
  );
}

// ── Site billboards (Times Square style) ─────────────────────────────────────

const BILLBOARD_LOAD_DISTANCE = 260;
const SNAPSHOT_REQUEST_DISTANCE = 190;
const SNAPSHOT_BATCH = 12;

function billboardPlacement(b) {
  const [fx, fz] = b.door?.facing ?? [0, 1];
  const front = b.front ?? b.size[2] / 2;
  const w = Math.min(9, Math.max(2.4, b.size[0] * 0.85));
  const h = w / 1.6;
  const onFacade = b.size[1] >= h + 4;
  const y = onFacade
    ? Math.min(b.size[1] - h / 2 - 0.6, Math.max(h / 2 + 2.6, b.size[1] * 0.42))
    : b.size[1] + h / 2 + 0.5;
  const out = onFacade ? front + 0.14 : Math.max(0.2, front - 0.4);
  return {
    id: b.id,
    pageId: b.pageId,
    position: [b.position[0] + fx * out, y, b.position[2] + fz * out],
    rotationY: Math.atan2(fx, fz),
    w,
    h,
    legs: onFacade ? 0 : y - h / 2 - b.size[1],
  };
}

/**
 * The page's real look — its above-the-fold screenshot — on a lit screen on
 * the building's street front (a rooftop sign on low buildings).
 *
 * Analysis captures the most important pages; for the others the city asks
 * the server for a snapshot as the camera comes near (a real browser visit,
 * stored like any other screenshot). While one is being taken the screen
 * says so; pages that can't be captured (errors, non-HTML) and demo pages
 * get no board — nothing is ever drawn in place of the real page.
 */
export function SiteBillboards() {
  const { world, nodeById, graph, source } = useWorldData();
  const t = useT();
  const scanId = graph.siteId;
  const live = source === "scan" && Boolean(scanId);
  const queryClient = useQueryClient();
  const key = useMemo(() => ["thumbnails", scanId], [scanId]);
  const { data } = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => thumbnailApi.get(scanId, signal),
    enabled: live,
    refetchInterval: (q) => (q.state.data?.pending.length ? 2500 : false),
  });

  const candidates = useMemo(() => {
    const out = [];
    for (const b of world.buildings) {
      const node = nodeById.get(b.pageId);
      if (!node) continue;
      const capturable = live && node.source === "scan" && node.statusCode !== null && node.statusCode < 400;
      if (!node.thumbnail && !capturable) continue;
      out.push({ ...billboardPlacement(b), title: node.title || node.url, stored: node.thumbnail ?? null });
    }
    return out;
  }, [world, nodeById, live]);

  // Ask for snapshots of nearby pages that have none, nearest first, a batch at a time.
  const asked = useRef(new Set());
  const lastAsk = useRef(-Infinity);
  const inFlight = useRef(false);
  useFrame(({ camera, clock }) => {
    if (!live || !data || inFlight.current || clock.elapsedTime - lastAsk.current < 1.2) return;
    lastAsk.current = clock.elapsedTime;
    const skip = new Set([...data.pending, ...data.failed]);
    const want = [];
    for (const c of candidates) {
      if (c.stored || data.ready[c.pageId] || skip.has(c.pageId) || asked.current.has(c.pageId)) continue;
      const d = Math.hypot(camera.position.x - c.position[0], camera.position.z - c.position[2]);
      if (d < SNAPSHOT_REQUEST_DISTANCE) want.push([d, c.pageId]);
    }
    if (!want.length) return;
    const ids = want
      .sort((a, b) => a[0] - b[0])
      .slice(0, SNAPSHOT_BATCH)
      .map((w) => w[1]);
    for (const id of ids) asked.current.add(id);
    inFlight.current = true;
    thumbnailApi
      .request(scanId, ids)
      .then((next) => queryClient.setQueryData(key, next))
      .catch(() => {})
      .finally(() => {
        inFlight.current = false;
      });
  });

  const boards = useMemo(() => {
    const pending = new Set(data?.pending ?? []);
    const out = [];
    for (const c of candidates) {
      const artifact = data?.ready[c.pageId] ?? c.stored;
      if (artifact) out.push({ ...c, artifact });
      else if (pending.has(c.pageId)) out.push({ ...c, artifact: null });
    }
    return out;
  }, [candidates, data]);
  if (!boards.length) return null;
  return (
    <group>
      {boards.map((bb) => (
        <Billboard
          key={bb.id}
          board={bb}
          scanId={scanId}
          capturingLabel={t("Taking a snapshot of the page…")}
        />
      ))}
    </group>
  );
}

function Billboard({ board, scanId, capturingLabel }) {
  const select = useWorldStore((s) => s.selectBuilding);
  const [near, setNear] = useState(false);
  const [texture, setTexture] = useState(null);
  const pos = useMemo(() => new THREE.Vector3(...board.position), [board.position]);
  useFrame(({ camera }) => {
    if (!near && camera.position.distanceTo(pos) < BILLBOARD_LOAD_DISTANCE) setNear(true);
  });
  // Load the picture once the camera has come near (and once it exists); keep it afterwards.
  useEffect(() => {
    if (!near || !board.artifact) return;
    let cancelled = false;
    new THREE.TextureLoader().load(
      `/api/scans/${encodeURIComponent(scanId)}/artifacts/${encodeURIComponent(board.artifact)}`,
      (tex) => {
        if (cancelled) return tex.dispose();
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        setTexture(tex);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [near, board.artifact, scanId]);
  useEffect(() => () => texture?.dispose(), [texture]);
  // While the snapshot is taken: the page's title and a note saying so.
  const placeholder = useMemo(() => {
    if (board.artifact || !near) return null;
    return makeTextTexture({
      width: 2.4,
      height: 1.5,
      background: "#0f172a",
      padding: 0.16,
      blocks: [
        { text: board.title, size: 0.16, weight: 600, color: "#e2e8f0", gap: 0.1 },
        { text: capturingLabel, size: 0.11, color: "#7dd3fc" },
      ],
    }).texture;
  }, [board.artifact, board.title, near, capturingLabel]);
  useEffect(() => () => placeholder?.dispose(), [placeholder]);
  const map = texture ?? placeholder;
  const { w, h } = board;
  return (
    <group
      position={board.position}
      rotation-y={board.rotationY}
      onClick={(e) => {
        e.stopPropagation();
        select(board.id);
      }}
    >
      {/* Frame and lit edge */}
      <mesh position-z={-0.08}>
        <boxGeometry args={[w + 0.3, h + 0.3, 0.14]} />
        <meshStandardMaterial color="#0b0d12" roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position-z={-0.005}>
        <planeGeometry args={[w + 0.16, h + 0.16]} />
        <meshBasicMaterial color={texture ? "#7dd3fc" : "#334155"} toneMapped={false} />
      </mesh>
      <mesh position-z={0.01}>
        <planeGeometry args={[w, h]} />
        {/* Keyed: the map arrives after creation and needs a new shader program. */}
        <meshBasicMaterial
          key={map ? map.uuid : "dark"}
          map={map}
          color={map ? "#ffffff" : "#111827"}
          toneMapped={false}
        />
      </mesh>
      {board.legs > 0
        ? [-1, 1].map((s) => (
            <mesh key={s} position={[s * w * 0.35, -h / 2 - board.legs / 2, -0.1]} raycast={() => null}>
              <boxGeometry args={[0.12, board.legs, 0.12]} />
              <meshStandardMaterial color="#2a3142" />
            </mesh>
          ))
        : null}
    </group>
  );
}
