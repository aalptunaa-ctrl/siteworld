/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { useT } from "@/i18n/ui";
import { useWorldStore } from "@/stores/world-store";

import { CORE_W, CORRIDOR_D, itemIndex, ROOM_D, roomStats, WALL_H } from "../engine/floor-plan.js";
import { normalizeUrl } from "../graph/url.js";
import { useWorldData } from "../world-context";

import { Display } from "./displays";
import { interiorPalette, makeTextTexture } from "./text-texture.js";
import { statLines } from "./room-stats.js";
import { useBuilding } from "./use-building.js";

/**
 * Inside a page's building: one floor per content group, rooms per content
 * zone, a display per content item. Only the active floor is built in
 * detail; the others are slabs and a silhouette, so the building reads as
 * one structure without paying for every floor's textures.
 */
export function BuildingInterior() {
  const lookup = useWorldData();
  const pageId = useWorldStore((s) => s.interiorPageId);
  const floorIndex = useWorldStore((s) => s.interiorFloor);
  const mode = useWorldStore((s) => s.interiorMode);
  const node = lookup.nodeById.get(pageId);
  const scanId = node?.source === "scan" ? lookup.graph.siteId : null;
  const { building, model } = useBuilding(node, scanId);
  const palette = useMemo(() => interiorPalette(model?.theme), [model]);
  const items = useMemo(() => (model ? itemIndex(model) : new Map()), [model]);
  const internalUrls = useMemo(() => new Set(lookup.graph.nodes.map((n) => n.normalizedUrl)), [lookup]);
  const findingsById = useMemo(() => new Map((node?.issues ?? []).map((i) => [i.id, i])), [node]);
  const ctx = useMemo(
    () => ({
      scanId,
      pageId,
      analysis: mode === "analysis",
      findingsById,
      isInternal: (href) => {
        const n = href ? normalizeUrl(href) : null;
        return Boolean(n && internalUrls.has(n));
      },
    }),
    [scanId, pageId, mode, findingsById, internalUrls],
  );
  useSceneBackground(palette.dark ? "#050608" : "#d9dde5");

  if (!node || !building) return null;
  const floor = building.floors[Math.min(floorIndex, building.floors.length - 1)];
  return (
    <group key={pageId}>
      <ambientLight intensity={1.0} />
      <directionalLight position={[10, 30, 18]} intensity={1.4} />
      <directionalLight position={[-12, 12, -8]} intensity={0.4} />
      <ExplorerCamera building={building} floor={floor} />
      <Silhouette building={building} active={floor.index} palette={palette} />
      <group position-y={floor.y}>
        <FloorShell floor={floor} building={building} palette={palette} />
        <Core building={building} floor={floor} palette={palette} />
        {floor.rooms.map((room) => (
          <group key={room.id} position-x={room.x}>
            <Room
              room={room}
              palette={palette}
              structureOnly={building.structureOnly}
              analysis={mode === "analysis"}
            />
            {room.displays.map((d) => {
              const entry = items.get(d.itemId);
              return entry ? (
                <Display key={d.itemId} d={d} item={entry.item} palette={palette} ctx={ctx} />
              ) : null;
            })}
          </group>
        ))}
      </group>
    </group>
  );
}

function useSceneBackground(color) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const prev = scene.background;
    scene.background = new THREE.Color(color);
    return () => {
      scene.background = prev;
    };
  }, [scene, color]);
}

/** Camera: overview of the active floor; eases to a room when one is selected. */
function ExplorerCamera({ building, floor }) {
  const camera = useThree((s) => s.camera);
  const controls = useRef(null);
  const roomId = useWorldStore((s) => s.selectedRoomId);
  const reducedMotion = usePrefersReducedMotion();
  const room = floor.rooms.find((r) => r.id === roomId);

  useEffect(() => {
    const c = controls.current;
    if (!c) return undefined;
    const y = floor.y;
    const target = room ? [room.x, y + 1.4, -0.6] : [floor.width / 2, y + 1.2, 0];
    const span = room ? Math.max(room.width, 8) : Math.min(Math.max(floor.width, 12), 60);
    const position = [target[0] + span * 0.08, y + span * 0.55 + 3, target[2] + span * 0.75 + 4];
    if (reducedMotion) {
      c.target.set(...target);
      camera.position.set(...position);
      c.update();
      return undefined;
    }
    const from = {
      tx: c.target.x,
      ty: c.target.y,
      tz: c.target.z,
      px: camera.position.x,
      py: camera.position.y,
      pz: camera.position.z,
    };
    const tween = gsap.to(from, {
      tx: target[0],
      ty: target[1],
      tz: target[2],
      px: position[0],
      py: position[1],
      pz: position[2],
      duration: 1.0,
      ease: "power3.inOut",
      onUpdate: () => {
        c.target.set(from.tx, from.ty, from.tz);
        camera.position.set(from.px, from.py, from.pz);
        c.update();
      },
    });
    return () => tween.kill();
  }, [floor, room, camera, reducedMotion]);

  useEffect(() => {
    const prev = { near: camera.near, far: camera.far };
    camera.near = 0.1;
    camera.far = 600;
    camera.updateProjectionMatrix();
    return () => {
      camera.near = prev.near;
      camera.far = prev.far;
      camera.updateProjectionMatrix();
    };
  }, [camera]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={2.5}
      maxDistance={Math.max(40, building.width * 1.4)}
      minPolarAngle={0.2}
      maxPolarAngle={1.45}
      screenSpacePanning
    />
  );
}

/** The other floors: slabs below, a faint outline above — the building as a whole. */
function Silhouette({ building, active, palette }) {
  const depth = ROOM_D + CORRIDOR_D;
  return (
    <group>
      {building.floors.map((f) =>
        f.index === active ? null : (
          <mesh key={f.id} position={[building.width / 2, f.y - 0.1, CORRIDOR_D / 2]} raycast={() => null}>
            <boxGeometry args={[building.width, 0.2, depth]} />
            <meshStandardMaterial
              color={palette.floor}
              transparent
              opacity={f.index < active ? 0.55 : 0.12}
              depthWrite={f.index < active}
            />
          </mesh>
        ),
      )}
      <lineSegments position={[building.width / 2, building.height / 2, CORRIDOR_D / 2]} raycast={() => null}>
        <edgesGeometry args={[new THREE.BoxGeometry(building.width, building.height, depth)]} />
        <lineBasicMaterial color={palette.accent} transparent opacity={0.35} />
      </lineSegments>
    </group>
  );
}

function FloorShell({ floor, building, palette }) {
  const depth = ROOM_D + CORRIDOR_D;
  return (
    <group>
      <mesh position={[floor.width / 2, -0.1, CORRIDOR_D / 2]} receiveShadow raycast={() => null}>
        <boxGeometry args={[Math.max(floor.width, building.width), 0.2, depth]} />
        <meshStandardMaterial color={palette.floor} roughness={0.9} />
      </mesh>
      {/* Corridor along the front. */}
      <mesh
        position={[floor.width / 2, 0.005, ROOM_D / 2 + CORRIDOR_D / 2]}
        rotation-x={-Math.PI / 2}
        raycast={() => null}
      >
        <planeGeometry args={[floor.width, CORRIDOR_D]} />
        <meshStandardMaterial color={palette.corridor} roughness={0.8} />
      </mesh>
    </group>
  );
}

const roomTypeLabel = {
  lobby: "Lobby",
  hall: "Entrance hall",
  showroom: "Showroom",
  pricing: "Pricing room",
  exhibition: "Exhibition",
  reading: "Reading room",
  gallery: "Gallery",
  data: "Data room",
  quotes: "Testimonials",
  faq: "FAQ room",
  contact: "Contact center",
  cinema: "Screening room",
  cta: "Call to action",
  directory: "Directory",
  intro: "Introduction",
};

function Plaque({ room, palette, analysis }) {
  const t = useT();
  const lines = statLines(roomStats(room), t, analysis);
  const key = `${room.id}|${lines.join("|")}`;
  const plaque = useMemo(
    () =>
      makeTextTexture({
        blocks: [
          { text: t("In this room"), size: 0.085, weight: 700, color: palette.accent, gap: 0.05 },
          ...lines.map((l) => ({ text: l, size: 0.075, color: palette.text, gap: 0.015 })),
        ],
        width: 1.3,
        height: 1.15,
        background: palette.panel,
        font: palette.font,
        border: palette.accent,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` holds the plaque's content
    [key, palette],
  );
  useEffect(() => () => plaque.texture.dispose(), [plaque]);
  if (lines.length === 0) return null;
  return (
    <mesh
      position={[-room.width / 2 + 0.09, 1.55, room.depth / 2 - 0.95]}
      rotation-y={Math.PI / 2}
      raycast={() => null}
    >
      <planeGeometry args={[1.3, 1.15]} />
      <meshBasicMaterial map={plaque.texture} toneMapped={false} />
    </mesh>
  );
}

function Room({ room, palette, structureOnly, analysis }) {
  const t = useT();
  const select = useWorldStore((s) => s.selectRoom);
  const selected = useWorldStore((s) => s.selectedRoomId === room.id);
  const W = room.width;
  const D = room.depth;
  const sign = useMemo(
    () =>
      makeTextTexture({
        blocks: [
          {
            text: `${room.title ?? t(roomTypeLabel[room.type] ?? "Room")}${room.part ? ` · ${room.part.index}/${room.part.of}` : ""}`,
            size: 0.2,
            weight: 700,
            color: palette.accentText,
          },
          { text: t(roomTypeLabel[room.type] ?? "Room"), size: 0.11, color: palette.accentText },
        ],
        width: Math.min(W - 1, 6),
        height: 0.7,
        background: palette.accent,
        font: palette.headingFont,
        radius: 0.08,
      }),
    [room.title, room.type, room.part, W, palette, t],
  );
  useEffect(() => () => sign.texture.dispose(), [sign]);
  const info = useMemo(() => {
    if (!structureOnly || !room.counts) return null;
    return makeTextTexture({
      blocks: [
        {
          text: room.title ?? t(roomTypeLabel[room.type] ?? "Room"),
          size: 0.16,
          weight: 700,
          color: palette.text,
          gap: 0.08,
        },
        {
          text: t("{w} words · {i} images · {l} links", {
            w: room.counts.words,
            i: room.counts.images,
            l: room.counts.links,
          }),
          size: 0.11,
          color: palette.text,
          gap: 0.08,
        },
        { text: t("The text of this section was not extracted."), size: 0.09, color: palette.muted },
      ],
      width: 4.2,
      height: 1.6,
      background: palette.panel,
      font: palette.font,
    });
  }, [structureOnly, room, palette, t]);
  useEffect(() => () => info?.texture.dispose(), [info]);

  const wallMat = <meshStandardMaterial color={palette.wall} roughness={0.85} />;
  return (
    <group>
      {/* Floor of the room: click to focus it. */}
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={0.01}
        onClick={(e) => {
          e.stopPropagation();
          select(selected ? null : room.id);
        }}
      >
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial
          color={selected ? palette.accent : palette.floor}
          transparent
          opacity={selected ? 0.35 : 1}
          roughness={0.9}
        />
      </mesh>
      {/* Back and side walls; the front is a low parapet so the room can be seen into. */}
      <mesh position={[0, WALL_H / 2, -D / 2]} raycast={() => null}>
        <boxGeometry args={[W, WALL_H, 0.12]} />
        {wallMat}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * W) / 2, WALL_H / 2, 0]} raycast={() => null}>
          <boxGeometry args={[0.12, WALL_H, D]} />
          {wallMat}
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`p${s}`} position={[s * (W / 4 + 0.6), 0.45, D / 2]} raycast={() => null}>
          <boxGeometry args={[Math.max(0.2, W / 2 - 1.2), 0.9, 0.12]} />
          {wallMat}
        </mesh>
      ))}
      <mesh position={[0, WALL_H + 0.45, -D / 2 + 0.1]} raycast={() => null}>
        <planeGeometry args={[Math.min(W - 1, 6), 0.7]} />
        <meshBasicMaterial map={sign.texture} toneMapped={false} />
      </mesh>
      {structureOnly ? null : <Plaque room={room} palette={palette} analysis={analysis} />}
      {info ? (
        <mesh position={[0, 1.6, -D / 2 + 0.1]} raycast={() => null}>
          <planeGeometry args={[4.2, 1.6]} />
          <meshBasicMaterial map={info.texture} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
}

/** Elevator shaft through every floor (click: floor selector) and stairs on the active floor. */
function Core({ building, floor, palette }) {
  const openSelector = useWorldStore((s) => s.setElevatorOpen);
  const steps = 12;
  return (
    <group>
      <group
        position={[1.3, 0, -1]}
        onClick={(e) => {
          e.stopPropagation();
          openSelector(true);
        }}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <mesh position-y={building.height / 2 - floor.y}>
          <boxGeometry args={[1.9, building.height, 1.9]} />
          <meshStandardMaterial color={palette.accent} transparent opacity={0.16} depthWrite={false} />
        </mesh>
        <mesh position-y={1.2}>
          <boxGeometry args={[1.6, 2.4, 1.6]} />
          <meshStandardMaterial color={palette.accent} roughness={0.3} metalness={0.4} />
        </mesh>
      </group>
      {Array.from({ length: steps }, (_, i) => (
        <mesh
          key={i}
          position={[3.4, (i + 0.5) * (floor.height / steps), -ROOM_D / 2 + 0.8 + i * 0.55]}
          raycast={() => null}
        >
          <boxGeometry args={[1.4, 0.12, 0.55]} />
          <meshStandardMaterial color={palette.wall} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[CORE_W / 2, WALL_H / 2, -ROOM_D / 2]} raycast={() => null}>
        <boxGeometry args={[CORE_W, WALL_H, 0.12]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />
      </mesh>
    </group>
  );
}
