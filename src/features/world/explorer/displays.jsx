/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { useT } from "@/i18n/ui";
import { contentApi } from "@/services/content-api";
import { useWorldStore } from "@/stores/world-store";

import { makeTextTexture } from "./text-texture.js";

/**
 * One 3D display per content item. Every display shows the item's own
 * content (text, image, price…) and opens it in the inspector when clicked.
 * Textures are created when the display mounts — only for the active floor —
 * and disposed when it unmounts.
 */

const SEVERITY_COLOR = { critical: "#ff3355", serious: "#ff9a2e", moderate: "#4d8dff", minor: "#9aa4bf" };

/** Canvas texture for `spec`, rebuilt only when `deps` change (the spec is derived from them). */
function useCanvasTexture(spec, deps) {
  const key = JSON.stringify(deps);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures what the spec depends on
  const value = useMemo(() => makeTextTexture(spec), [key]);
  useEffect(() => () => value.texture.dispose(), [value]);
  return value.texture;
}

/** Image texture through the same-origin media route; null while loading or on failure. */
function useImageTexture(src, ctx) {
  const [state, setState] = useState({ texture: null, failed: false });
  useEffect(() => {
    if (!src || !ctx.scanId) return undefined;
    let alive = true;
    let tex = null;
    new THREE.TextureLoader().load(
      contentApi.mediaUrl(ctx.scanId, ctx.pageId, src),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        tex = t;
        if (alive) setState({ texture: t, failed: false });
        else t.dispose();
      },
      undefined,
      () => alive && setState({ texture: null, failed: true }),
    );
    return () => {
      alive = false;
      tex?.dispose();
    };
  }, [src, ctx.scanId, ctx.pageId]);
  return state;
}

function Clickable({ itemId, children, ...props }) {
  const inspect = useWorldStore((s) => s.inspectItem);
  return (
    <group
      {...props}
      onClick={(e) => {
        e.stopPropagation();
        inspect(itemId);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      {children}
    </group>
  );
}

function Plane({ w, h, texture, color, z = 0.01 }) {
  return (
    <mesh position-z={z}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texture ?? null} color={texture ? "#ffffff" : color} toneMapped={false} />
    </mesh>
  );
}

/** A framed text panel. */
function TextPanel({ d, blocks, palette, background, border }) {
  const texture = useCanvasTexture(
    { blocks, width: d.w, height: d.h, background: background ?? palette.panel, font: palette.font, border },
    [d.itemId, d.w, d.h, palette.panel, palette.text],
  );
  return (
    <>
      <mesh position-z={-0.02}>
        <boxGeometry args={[d.w + 0.06, d.h + 0.06, 0.03]} />
        <meshStandardMaterial color={palette.accent} roughness={0.6} />
      </mesh>
      <Plane w={d.w} h={d.h} texture={texture} />
    </>
  );
}

function ImagePanel({ d, src, alt, palette, ctx, frame = true }) {
  const t = useT();
  const { texture, failed } = useImageTexture(src, ctx);
  const fallback = useCanvasTexture(
    {
      blocks: [
        {
          text: failed ? t("Image could not be loaded") : t("Loading image…"),
          size: 0.09,
          weight: 600,
          color: palette.muted,
        },
        { text: alt ? `alt: ${alt}` : t("no alt text"), size: 0.075, color: palette.muted },
      ],
      width: d.w,
      height: d.h,
      background: palette.wall,
      font: palette.font,
    },
    [d.itemId, failed, d.w, d.h, t.locale],
  );
  return (
    <>
      {frame ? (
        <mesh position-z={-0.03}>
          <boxGeometry args={[d.w + 0.12, d.h + 0.12, 0.05]} />
          <meshStandardMaterial color="#1b1d22" roughness={0.4} metalness={0.3} />
        </mesh>
      ) : null}
      <Plane w={d.w} h={d.h} texture={texture ?? fallback} />
    </>
  );
}

function Marker({ findings, height }) {
  if (!findings?.length) return null;
  const color = SEVERITY_COLOR[findings[0].severity] ?? SEVERITY_COLOR.minor;
  return (
    <group position={[0, height / 2 + 0.35, 0.15]}>
      <mesh>
        <sphereGeometry args={[0.16, 16, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.28, 0.03, 8, 24]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * @param {{ d: object, item: object, palette: object, ctx: { scanId: string | null, pageId: string, analysis: boolean,
 *   findingsById: Map<string, object>, isInternal: (href: string) => boolean } }} props
 */
export function Display({ d, item, palette, ctx }) {
  const t = useT();
  const findings = ctx.analysis
    ? (item.findingIds ?? []).map((id) => ctx.findingsById.get(id)).filter(Boolean)
    : [];
  const body = (() => {
    const title = (text, size = 0.11) => ({
      text,
      size,
      weight: palette.headingWeight,
      color: palette.text,
      gap: 0.06,
    });
    const textBlock = (text, size = 0.078) => ({ text, size, color: palette.text, gap: 0.04 });
    switch (d.kind) {
      case "title":
        return (
          <TextPanel
            d={d}
            palette={palette}
            background={palette.wall}
            blocks={[{ ...title(item.text, item.level <= 2 ? 0.16 : 0.12), color: palette.text }]}
          />
        );
      case "text":
        return <TextPanel d={d} palette={palette} blocks={[textBlock(item.text)]} />;
      case "quote":
        return (
          <TextPanel
            d={d}
            palette={palette}
            blocks={[
              textBlock(`“${item.text}”`, 0.085),
              item.author ? { text: `— ${item.author}`, size: 0.07, color: palette.muted } : null,
            ].filter(Boolean)}
          />
        );
      case "list":
        return (
          <TextPanel
            d={d}
            palette={palette}
            blocks={item.items.map((t, i) => textBlock(`${item.ordered ? `${i + 1}.` : "•"} ${t}`, 0.072))}
          />
        );
      case "table":
        return (
          <TextPanel
            d={d}
            palette={palette}
            blocks={[
              { text: item.headers.join("  |  "), size: 0.072, weight: 700, color: palette.text },
              ...item.rows.map((r) => textBlock(r.join("  |  "), 0.066)),
            ]}
          />
        );
      case "faq":
        return (
          <TextPanel
            d={d}
            palette={palette}
            blocks={[
              title(item.question, 0.085),
              { text: t("Click to read the answer"), size: 0.06, color: palette.muted },
            ]}
          />
        );
      case "image":
      case "logo":
        return (
          <ImagePanel
            d={d}
            src={item.src}
            alt={item.alt}
            palette={palette}
            ctx={ctx}
            frame={d.kind === "image"}
          />
        );
      case "video":
        return item.poster ? (
          <ImagePanel d={d} src={item.poster} alt={item.title} palette={palette} ctx={ctx} />
        ) : (
          <TextPanel
            d={d}
            palette={palette}
            background="#0b0d12"
            blocks={[
              { text: `▶ ${t("Video")}`, size: 0.18, weight: 700, color: "#ffffff" },
              { text: item.title ?? item.provider ?? "", size: 0.08, color: "#c8ccd6" },
            ]}
          />
        );
      case "screenshot":
        return <ScreenshotScreen d={d} item={item} palette={palette} ctx={ctx} />;
      case "door":
        return <Door d={d} item={item} palette={palette} internal={ctx.isInternal(item.href)} />;
      case "product":
      case "card":
        return <Pedestal d={d} item={item} palette={palette} ctx={ctx} />;
      case "stat":
        return <StatPillar d={d} item={item} palette={palette} />;
      case "form":
        return <Kiosk d={d} item={item} palette={palette} />;
      case "cta":
        return <CtaSign d={d} item={item} palette={palette} />;
      default:
        return <TextPanel d={d} palette={palette} blocks={[textBlock(item.text ?? "")]} />;
    }
  })();
  return (
    <Clickable itemId={item.id} position={d.position} rotation-y={d.rotationY}>
      {body}
      <Marker findings={findings} height={d.h} />
    </Clickable>
  );
}

function Door({ d, item, palette, internal }) {
  const t = useT();
  const label = useCanvasTexture(
    {
      blocks: [
        { text: item.text, size: 0.1, weight: 600, color: "#ffffff" },
        { text: internal ? t("Page in this city") : t("External link"), size: 0.065, color: "#e6e8ee" },
      ],
      width: d.w - 0.1,
      height: 0.62,
      background: internal ? "#0e7490" : "#9a5b13",
      padding: 0.06,
    },
    [item.id, internal, t.locale],
  );
  return (
    <group>
      <mesh position-z={-0.02}>
        <boxGeometry args={[d.w + 0.14, d.h + 0.1, 0.06]} />
        <meshStandardMaterial color={palette.accent} roughness={0.5} />
      </mesh>
      <mesh position-z={0.015}>
        <planeGeometry args={[d.w, d.h]} />
        <meshBasicMaterial
          color={internal ? "#22d3ee" : "#f5a524"}
          transparent
          opacity={0.35}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, d.h / 2 - 0.42, 0.03]}>
        <planeGeometry args={[d.w - 0.1, 0.62]} />
        <meshBasicMaterial map={label} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Pedestal({ d, item, palette, ctx }) {
  const imgH = 0.9;
  const text = useCanvasTexture(
    {
      blocks: [
        { text: item.title ?? "", size: 0.1, weight: palette.headingWeight, color: palette.text, gap: 0.03 },
        item.price ? { text: item.price, size: 0.11, weight: 700, color: palette.accent, gap: 0.03 } : null,
        item.text ? { text: item.text, size: 0.065, color: palette.muted } : null,
      ].filter(Boolean),
      width: 1.6,
      height: 0.95,
      background: palette.panel,
      font: palette.font,
      padding: 0.08,
    },
    [item.id],
  );
  return (
    <group position-y={-d.h / 2}>
      <mesh position-y={0.4}>
        <boxGeometry args={[1.5, 0.8, 0.9]} />
        <meshStandardMaterial color={palette.wall} roughness={0.7} />
      </mesh>
      <group position={[0, 0.8 + imgH / 2 + 0.98, 0]}>
        {item.image?.src ? (
          <ImagePanel
            d={{ itemId: `${item.id}:img`, w: 1.5, h: imgH }}
            src={item.image.src}
            alt={item.image.alt}
            palette={palette}
            ctx={ctx}
          />
        ) : null}
      </group>
      <mesh position={[0, 0.8 + 0.5, 0.05]}>
        <planeGeometry args={[1.6, 0.95]} />
        <meshBasicMaterial map={text} toneMapped={false} />
      </mesh>
    </group>
  );
}

function StatPillar({ d, item, palette }) {
  const face = useCanvasTexture(
    {
      blocks: [
        { text: item.value, size: 0.26, weight: 800, color: palette.accent, gap: 0.04 },
        item.label ? { text: item.label, size: 0.075, color: palette.text } : null,
      ].filter(Boolean),
      width: 1.2,
      height: 0.9,
      background: palette.panel,
      font: palette.headingFont,
    },
    [item.id],
  );
  return (
    <group position-y={-d.h / 2}>
      <mesh position-y={0.35}>
        <cylinderGeometry args={[0.5, 0.6, 0.7, 24]} />
        <meshStandardMaterial color={palette.accent} roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <planeGeometry args={[1.2, 0.9]} />
        <meshBasicMaterial map={face} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Kiosk({ d, item, palette }) {
  const t = useT();
  const screen = useCanvasTexture(
    {
      blocks: [
        {
          text: t("Form · {n} fields", { n: item.fields.length }),
          size: 0.1,
          weight: 700,
          color: palette.text,
          gap: 0.05,
        },
        ...item.fields.slice(0, 7).map((f) => ({
          text: `${f.label || f.name || f.type}${f.required ? " *" : ""}  ·  ${f.type}`,
          size: 0.07,
          color: palette.text,
          gap: 0.02,
        })),
        item.submitLabel
          ? { text: `[ ${item.submitLabel} ]`, size: 0.08, weight: 700, color: palette.accent }
          : null,
      ].filter(Boolean),
      width: 2.2,
      height: 1.3,
      background: palette.panel,
      font: palette.font,
    },
    [item.id, t.locale],
  );
  return (
    <group position-y={-d.h / 2}>
      <mesh position-y={0.5}>
        <boxGeometry args={[1.2, 1, 0.6]} />
        <meshStandardMaterial color={palette.wall} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.6, 0.1]} rotation-x={-0.25}>
        <planeGeometry args={[2.2, 1.3]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
    </group>
  );
}

function CtaSign({ d, item, palette }) {
  const sign = useCanvasTexture(
    {
      blocks: [{ text: item.text ?? "", size: 0.13, weight: 700, color: palette.accentText }],
      width: 1.4,
      height: 0.5,
      background: palette.accent,
      font: palette.font,
      radius: 0.12,
    },
    [item.id],
  );
  return (
    <group position-y={-d.h / 2}>
      <mesh position-y={0.55}>
        <cylinderGeometry args={[0.04, 0.04, 1.1, 8]} />
        <meshStandardMaterial color="#2a2f3a" />
      </mesh>
      <mesh position-y={1.15}>
        <planeGeometry args={[1.4, 0.5]} />
        <meshBasicMaterial map={sign} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * The section as it looked on the website: its screenshot on a wall screen.
 * Tall sections show their top part (the inspector shows all of it).
 */
function ScreenshotScreen({ d, item, palette, ctx }) {
  const t = useT();
  const [texture, setTexture] = useState(null);
  const [fit, setFit] = useState({ w: d.w, h: d.h });
  useEffect(() => {
    if (!ctx.scanId || !item.artifact) return undefined;
    let alive = true;
    let tex = null;
    new THREE.TextureLoader().load(contentApi.artifactUrl(ctx.scanId, item.artifact), (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = 8;
      const imageAspect = loaded.image.width / loaded.image.height;
      const screenAspect = d.w / d.h;
      if (imageAspect < screenAspect) {
        // Taller than the screen: show the top of the section.
        loaded.repeat.set(1, imageAspect / screenAspect);
        loaded.offset.set(0, 1 - imageAspect / screenAspect);
      }
      tex = loaded;
      // Wide, short sections (a header bar) are shown whole, letterboxed — never cropped to empty space.
      if (alive) {
        setFit(imageAspect > screenAspect ? { w: d.w, h: d.w / imageAspect } : { w: d.w, h: d.h });
        setTexture(loaded);
      } else loaded.dispose();
    });
    return () => {
      alive = false;
      tex?.dispose();
    };
  }, [ctx.scanId, item.artifact, d.w, d.h]);
  const caption = useCanvasTexture(
    {
      blocks: [{ text: t("As on the website"), size: 0.09, weight: 600, color: "#ffffff" }],
      width: 1.8,
      height: 0.26,
      background: "#111318",
      padding: 0.06,
      radius: 0.03,
    },
    [t.locale],
  );
  return (
    <group>
      {/* Monitor bezel */}
      <mesh position-z={-0.04}>
        <boxGeometry args={[d.w + 0.2, d.h + 0.2, 0.08]} />
        <meshStandardMaterial color="#111318" roughness={0.35} metalness={0.4} />
      </mesh>
      <mesh position-z={0.005}>
        <planeGeometry args={[fit.w, fit.h]} />
        {/* Keyed: a map added after creation needs a new shader program. */}
        <meshBasicMaterial
          key={texture ? "map" : "plain"}
          map={texture}
          color={texture ? "#ffffff" : palette.wall}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-d.w / 2 + 0.9, -d.h / 2 - 0.05, 0.02]}>
        <planeGeometry args={[1.8, 0.26]} />
        <meshBasicMaterial map={caption} toneMapped={false} />
      </mesh>
    </group>
  );
}
