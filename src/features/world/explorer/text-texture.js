/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import * as THREE from "three";

/**
 * Text drawn onto a canvas texture for a wall panel: wrapped lines, the
 * page's own font family and colours, and an ellipsis when the panel is full
 * (the inspector shows the full text). No network fonts, so any script
 * renders, including Turkish.
 */

const PX_PER_UNIT = 220;

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * @param {{ blocks: { text: string, size?: number, weight?: string | number, color?: string, gap?: number }[],
 *   width: number, height: number, background: string, padding?: number, font?: string, radius?: number,
 *   border?: string }} spec  width/height in world units
 */
export function makeTextTexture(spec) {
  const w = Math.max(64, Math.round(spec.width * PX_PER_UNIT));
  const h = Math.max(64, Math.round(spec.height * PX_PER_UNIT));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const pad = (spec.padding ?? 0.12) * PX_PER_UNIT;
  const radius = (spec.radius ?? 0.04) * PX_PER_UNIT;
  ctx.fillStyle = spec.background;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, radius);
  ctx.fill();
  if (spec.border) {
    ctx.strokeStyle = spec.border;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  const family = spec.font || "system-ui, sans-serif";
  let y = pad;
  let overflow = false;
  for (const b of spec.blocks) {
    if (!b.text) continue;
    const size = (b.size ?? 0.085) * PX_PER_UNIT;
    ctx.font = `${b.weight ?? 400} ${size}px ${family}`;
    ctx.fillStyle = b.color ?? "#111";
    ctx.textBaseline = "top";
    const lineH = size * 1.3;
    const lines = wrap(ctx, b.text, w - pad * 2);
    for (let i = 0; i < lines.length; i++) {
      if (y + lineH > h - pad) {
        overflow = true;
        break;
      }
      const last = y + lineH * 2 > h - pad && i < lines.length - 1;
      ctx.fillText(last ? `${lines[i].replace(/\s+\S*$/, "")} …` : lines[i], pad, y);
      y += lineH;
      if (last) {
        overflow = true;
        break;
      }
    }
    if (overflow) break;
    y += (b.gap ?? 0.05) * PX_PER_UNIT;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, overflow };
}

/** Relative luminance of a CSS colour (for picking readable text). */
export function luminance(css) {
  const c = new THREE.Color();
  try {
    c.setStyle(css);
  } catch {
    return 1;
  }
  const lin = (v) => v; // THREE.Color is already linear after setStyle
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** Interior palette from the page's theme, with safe fallbacks and readable contrast. */
export function interiorPalette(theme) {
  const background = theme?.background ?? "rgb(244, 246, 250)";
  const dark = luminance(background) < 0.2;
  const text = theme?.text ?? (dark ? "rgb(235, 238, 245)" : "rgb(20, 24, 33)");
  const accent =
    theme?.button?.background ?? theme?.brandColors?.[0] ?? theme?.themeColor ?? "rgb(61, 115, 255)";
  const mix = (css, toward, t) => {
    const a = new THREE.Color();
    a.setStyle(css);
    return `#${a.lerp(new THREE.Color(toward), t).getHexString()}`;
  };
  return {
    dark,
    background,
    text,
    accent,
    accentText: theme?.button?.color ?? "#ffffff",
    font: theme?.fontFamily ?? null,
    headingFont: theme?.headingFont ?? theme?.fontFamily ?? null,
    headingWeight: theme?.headingWeight ?? 700,
    wall: mix(background, dark ? "#ffffff" : "#000000", dark ? 0.06 : 0.04),
    floor: mix(background, dark ? "#000000" : "#8890a0", dark ? 0.35 : 0.25),
    panel: mix(background, dark ? "#ffffff" : "#ffffff", dark ? 0.05 : 0.6),
    muted: mix(text, background, 0.4),
    corridor: mix(background, dark ? "#ffffff" : "#000000", dark ? 0.12 : 0.1),
  };
}
