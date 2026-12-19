/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useEffect, useRef } from "react";

import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { useT } from "@/i18n/ui";

/**
 * The city going up while the scan runs: every page the crawler reads rises
 * as a building on a small isometric grid, the first pages in the middle and
 * later ones spiralling outward. Height follows the page's link count; pages
 * that answer with an error are red and smoke. Drawn on a 2D canvas, so it
 * costs nothing next to the scan itself.
 *
 * @param {{ pages: { seq: number, failed: boolean, links: number, depth: number | null, at: number }[], running: boolean }} props
 */
export function ScanSkyline({ pages, running }) {
  const t = useT();
  const canvasRef = useRef(null);
  const pagesRef = useRef(pages);
  const reducedMotion = usePrefersReducedMotion();
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let frame = 0;
    let scale = 1;
    const draw = (now) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const list = pagesRef.current;
      const cells = lots(list.length);
      const heights = list.map((p, k) => heightOf(p, k));
      const tallest = Math.max(30, ...heights);

      // Fit the spread of the grid into the canvas; ease the zoom as it grows.
      let reach = 2;
      for (const [i, j] of cells) reach = Math.max(reach, Math.abs(i) + Math.abs(j) + 1);
      const target = Math.min(1.4, w / (reach * CELL * 1.1), (h - 24) / (reach * CELL * 0.5 + tallest));
      scale += (target - scale) * (reducedMotion ? 1 : 0.06);
      const cx = w / 2;
      const cy = (h + tallest * scale) / 2 + 4;
      const iso = (i, j) => [cx + ((i - j) * CELL * scale) / 2, cy + ((i + j) * CELL * scale) / 4];

      // Ground: a faint diamond grid under the buildings.
      ctx.strokeStyle = "rgba(120, 150, 255, 0.08)";
      ctx.lineWidth = 1;
      for (let k = -reach; k <= reach; k++) {
        const [ax, ay] = iso(k - 0.5, -reach - 0.5);
        const [bx, by] = iso(k - 0.5, reach + 0.5);
        const [px, py] = iso(-reach - 0.5, k - 0.5);
        const [qx, qy] = iso(reach + 0.5, k - 0.5);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.moveTo(px, py);
        ctx.lineTo(qx, qy);
        ctx.stroke();
      }

      // Back to front.
      const order = list
        .map((p, k) => ({ p, k, cell: cells[k] }))
        .sort((a, b) => a.cell[0] + a.cell[1] - (b.cell[0] + b.cell[1]));
      let busy = false;
      for (const { p, k, cell } of order) {
        const age = reducedMotion ? 1 : Math.min(1, (now - p.at) / RISE_MS);
        if (age < 1) busy = true;
        const rise = 1 - (1 - age) ** 3;
        const height = heights[k] * scale * rise;
        drawBlock(ctx, iso(cell[0], cell[1]), CELL * scale * 0.36, height, p, k);
        if (p.failed && rise > 0.6)
          drawSmoke(ctx, iso(cell[0], cell[1]), height, now, k, scale, reducedMotion);
      }
      if (busy || running || list.some((p) => p.failed)) frame = requestAnimationFrame(draw);
      else frame = 0;
    };
    frame = requestAnimationFrame(draw);
    // Pages keep arriving: make sure the loop is going.
    const wake = setInterval(() => {
      if (!frame) frame = requestAnimationFrame(draw);
    }, 400);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(wake);
    };
  }, [running, reducedMotion]);

  return (
    <figure className="mt-6 overflow-hidden rounded-md border border-line bg-[radial-gradient(ellipse_at_50%_70%,rgba(61,115,255,0.16),transparent_70%)]">
      <canvas
        ref={canvasRef}
        className="block h-56 w-full sm:h-64"
        role="img"
        aria-label={t("The city being built: {n} pages so far", { n: pages.length })}
      />
      <figcaption className="border-t border-line px-3 py-1.5 text-[11px] text-ink-400">
        {running
          ? t("Each page the crawler reads becomes a building. Red ones answer with an error.")
          : t("{n} pages became buildings. Red ones answer with an error.", { n: pages.length })}
      </figcaption>
    </figure>
  );
}

const CELL = 26;
const RISE_MS = 900;
const HUES = [
  [61, 115, 255],
  [47, 216, 232],
  [154, 130, 255],
  [92, 160, 255],
];

/** Building lots in a square spiral from the centre, leaving every fourth row and column as a street. */
const lotCache = [];
let spiralIndex = 0;
function lots(n) {
  while (lotCache.length < n) {
    const cell = spiralCell(spiralIndex++);
    if (mod(cell[0] + 2, 4) !== 0 && mod(cell[1] + 2, 4) !== 0) lotCache.push(cell);
  }
  return lotCache;
}

const mod = (a, b) => ((a % b) + b) % b;

/** The k-th cell of a square spiral: (0,0), then ring by ring. */
function spiralCell(k) {
  if (k === 0) return [0, 0];
  const ring = Math.ceil((Math.sqrt(k + 1) - 1) / 2);
  const side = 2 * ring;
  const pos = k - (2 * ring - 1) ** 2;
  if (pos < side) return [ring, -ring + 1 + pos];
  if (pos < side * 2) return [ring - 1 - (pos - side), ring];
  if (pos < side * 3) return [-ring, ring - 1 - (pos - side * 2)];
  return [-ring + 1 + (pos - side * 3), -ring];
}

/** Height in pixels: more links, taller; the homepage tallest; a little variety. */
function heightOf(page, k) {
  if (page.failed) return 12;
  const vary = 0.65 + ((k * 0.618) % 1) * 0.5;
  return Math.round(10 + Math.min(46, Math.sqrt(page.links) * 3.2) * vary + (k === 0 ? 26 : 0));
}

function drawBlock(ctx, [x, y], r, height, page, k) {
  const [cr, cg, cb] = page.failed ? [255, 84, 112] : HUES[(page.depth ?? 3) % HUES.length];
  const shade = (f) => `rgb(${Math.round(cr * f)}, ${Math.round(cg * f)}, ${Math.round(cb * f)})`;
  const top = y - height;
  // Left face
  ctx.fillStyle = shade(0.42);
  ctx.beginPath();
  ctx.moveTo(x - r, y - r / 2);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y - height);
  ctx.lineTo(x - r, y - r / 2 - height);
  ctx.closePath();
  ctx.fill();
  // Right face
  ctx.fillStyle = shade(0.6);
  ctx.beginPath();
  ctx.moveTo(x + r, y - r / 2);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y - height);
  ctx.lineTo(x + r, y - r / 2 - height);
  ctx.closePath();
  ctx.fill();
  // Roof
  ctx.fillStyle = shade(0.9);
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x + r, top - r / 2);
  ctx.lineTo(x, top - r);
  ctx.lineTo(x - r, top - r / 2);
  ctx.closePath();
  ctx.fill();
  // Lit windows on the right face.
  if (height > 10 && !page.failed) {
    ctx.fillStyle = "rgba(255, 230, 190, 0.85)";
    const rows = Math.floor(height / 7);
    for (let row = 1; row < rows; row++) {
      for (let col = 0; col < 2; col++) {
        if ((k * 31 + row * 7 + col * 13) % 5 > 1) continue;
        const u = (col + 0.55) / 2.2;
        ctx.fillRect(x + r * u, y - r * u * 0.5 - row * 7, Math.max(1.2, r * 0.16), 2.2);
      }
    }
  }
}

function drawSmoke(ctx, [x, y], height, now, k, scale, still) {
  for (let n = 0; n < 4; n++) {
    const t = still ? n / 4 : (now / 2600 + n / 4 + k * 0.13) % 1;
    const px = x + Math.sin(t * 5 + k) * 4 * scale + t * 10 * scale;
    const py = y - height - 6 * scale - t * 34 * scale;
    ctx.fillStyle = `rgba(150, 150, 165, ${0.35 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(px, py, (3 + t * 8) * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}
