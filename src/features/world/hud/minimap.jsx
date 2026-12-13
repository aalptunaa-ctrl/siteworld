/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { Map as MapIcon, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { palette } from "@/config/theme";
import { cn } from "@/lib/utils";
import { useWorldStore } from "@/stores/world-store";

import { cameraState } from "../components/camera-state.js";
import { encodeBuilding } from "../encoding.js";
import { useInteractionState } from "../use-interaction-state.js";
import { useWorldData } from "../world-context";
import { useT } from "@/i18n/ui";

const SIZE = 196;
const PAD = 8;

/**
 * Top-down map of the whole city: streets, canal and bridges, buildings in
 * the current mode's colours, transit hubs, and the camera's position and
 * view direction. Click anywhere to fly there. Search and the district list
 * remain the keyboard route to every page.
 */
export function Minimap() {
  const t = useT();
  const lookup = useWorldData();
  const { world, maxInDegree } = lookup;
  const mode = useWorldStore((s) => s.mode);
  const selected = useWorldStore((s) => s.selectedBuildingId);
  const focusPoint = useWorldStore((s) => s.focusPoint);
  const viewMode = useWorldStore((s) => s.viewMode);
  const emphasis = useInteractionState();
  const [open, setOpen] = useState(true);
  const base = useRef(null);
  const overlay = useRef(null);

  // World → minimap pixels, uniform scale over the city's bounds.
  const map = useMemo(() => {
    const [x0, , z0] = world.bounds.min;
    const [x1, , z1] = world.bounds.max;
    const span = Math.max(x1 - x0, z1 - z0, 1);
    const k = (SIZE - PAD * 2) / span;
    const ox = PAD + (SIZE - PAD * 2 - (x1 - x0) * k) / 2;
    const oz = PAD + (SIZE - PAD * 2 - (z1 - z0) * k) / 2;
    return {
      k,
      to: (x, z) => [ox + (x - x0) * k, oz + (z - z0) * k],
      from: (px, pz) => [x0 + (px - ox) / k, z0 + (pz - oz) / k],
    };
  }, [world.bounds]);

  useEffect(() => {
    const canvas = base.current;
    if (!canvas || !open) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);

    for (const s of world.streets ?? []) {
      const [ax, az] = map.to(s.start[0], s.start[1]);
      const [bx, bz] = map.to(s.end[0], s.end[1]);
      ctx.strokeStyle = s.kind === "boulevard" ? "#ffc46b88" : "#3a4566";
      ctx.lineWidth = Math.max(1, s.width * map.k * (s.kind === "boulevard" ? 1 : 0.8));
      ctx.beginPath();
      ctx.moveTo(ax, az);
      ctx.lineTo(bx, bz);
      ctx.stroke();
    }
    const o = world.outskirts;
    if (o) {
      const [cx0, cz0] = map.to(o.canal.x0, o.canal.z0);
      const [cx1, cz1] = map.to(o.canal.x1, o.canal.z1);
      ctx.fillStyle = "#16406a";
      ctx.fillRect(cx0, cz0, cx1 - cx0, cz1 - cz0);
      ctx.strokeStyle = "#f5a524";
      ctx.lineWidth = 2;
      for (const b of o.bridges) {
        const [ax, az] = map.to(b.start[0], b.start[1]);
        const [bx, bz] = map.to(b.end[0], b.end[1]);
        ctx.beginPath();
        ctx.moveTo(ax, az);
        ctx.lineTo(bx, bz);
        ctx.stroke();
      }
    }
    world.buildings.forEach((b, i) => {
      const node = lookup.nodeById.get(b.pageId);
      const district = lookup.districtById.get(b.districtId);
      const { hex } = encodeBuilding(mode, node, { maxInDegree, colorKey: district.colorKey });
      const [x, z] = map.to(b.position[0], b.position[2]);
      const w = Math.max(2, b.size[0] * map.k);
      const d = Math.max(2, b.size[2] * map.k);
      ctx.globalAlpha = emphasis.dim[i] > 0.5 ? 0.25 : 1;
      ctx.fillStyle = mode === "city" ? lighten(hex) : hex;
      ctx.fillRect(x - w / 2, z - d / 2, w, d);
      if (b.id === selected) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - w / 2 - 1.5, z - d / 2 - 1.5, w + 3, d + 3);
      }
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.cyan400;
    for (const h of world.hubs ?? []) {
      const [x, z] = map.to(h.position[0], h.position[1]);
      ctx.beginPath();
      ctx.arc(x, z, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [world, map, mode, selected, lookup, maxInDegree, emphasis, open]);

  // Camera marker on its own canvas, redrawn on animation frames.
  useEffect(() => {
    const canvas = overlay.current;
    if (!canvas || !open) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    const ctx = canvas.getContext("2d");
    let raf = 0;
    let last = "";
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const key = `${cameraState.x.toFixed(1)},${cameraState.z.toFixed(1)},${cameraState.tx.toFixed(1)},${cameraState.tz.toFixed(1)}`;
      if (key === last) return;
      last = key;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);
      const [cx, cz] = map.to(cameraState.x, cameraState.z);
      const [tx, tz] = map.to(cameraState.tx, cameraState.tz);
      const angle = Math.atan2(tz - cz, tx - cx);
      // View cone.
      ctx.fillStyle = "rgba(125, 211, 252, 0.18)";
      ctx.beginPath();
      ctx.moveTo(cx, cz);
      ctx.arc(cx, cz, 40, angle - 0.4, angle + 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cz, 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (viewMode === "orbit") {
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(tx, tz, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [map, open, viewMode]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="glass pointer-events-auto flex size-9 items-center justify-center rounded-sm border border-line-strong text-ink-200 hover:text-ink-50"
        aria-label={t("Show minimap")}
      >
        <MapIcon className="size-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="glass pointer-events-auto relative rounded-md border border-line-strong p-1 shadow-md">
      <div
        className={cn("relative cursor-crosshair overflow-hidden rounded-sm bg-night-950/80")}
        style={{ width: SIZE, height: SIZE }}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const [x, z] = map.from(e.clientX - r.left, e.clientY - r.top);
          focusPoint(x, z);
        }}
        role="img"
        aria-label={t("Minimap of {n} buildings. Click to move the camera there.", {
          n: world.buildings.length,
        })}
      >
        <canvas ref={base} style={{ width: SIZE, height: SIZE }} className="absolute inset-0" />
        <canvas ref={overlay} style={{ width: SIZE, height: SIZE }} className="absolute inset-0" />
      </div>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="absolute top-2 right-2 rounded-xs bg-night-950/70 p-0.5 text-ink-400 hover:text-ink-50"
        aria-label={t("Hide minimap")}
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

/** City-mode colours are dark façade tints; lift them so they read on the map. */
function lighten(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v) => Math.min(255, Math.round(v * 1.9 + 30));
  return `rgb(${f((n >> 16) & 255)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}
