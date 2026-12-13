/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import Link from "next/link";
import { useId } from "react";

import { routes } from "@/config/routes";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

/**
 * Towers of the mark, on its 32×32 grid. `lit` lists each window row
 * (two columns); 1 = light on. Keep in sync with src/app/icon.svg, the
 * source of the favicon and app icons.
 */
const TOWERS = [
  {
    x: 6.5,
    y: 13,
    h: 10,
    fill: "var(--sw-ink-400)",
    lit: [
      [1, 0],
      [0, 1],
    ],
  },
  {
    x: 13.25,
    y: 6.5,
    h: 16.5,
    fill: "var(--sw-electric-500)",
    lit: [
      [1, 1],
      [0, 1],
      [1, 0],
      [0, 0],
    ],
  },
  {
    x: 20,
    y: 10.5,
    h: 12.5,
    fill: "var(--sw-violet-400)",
    lit: [
      [0, 1],
      [1, 0],
      [1, 1],
    ],
  },
];
const WINDOW_LIT = "#ffe08a";

/**
 * The SiteWorld mark: a small city standing on a planet — the site and its
 * world. Some windows are lit, like a city at night.
 */
export function LogoMark({ className }) {
  const clipId = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("size-7", className)}>
      <defs>
        <clipPath id={clipId}>
          <circle cx="16" cy="16" r="14" />
        </clipPath>
      </defs>
      <circle cx="16" cy="16" r="14" fill="var(--sw-night-900)" />
      <g clipPath={`url(#${clipId})`}>
        {TOWERS.map((t) => (
          <g key={t.x}>
            <rect x={t.x} y={t.y} width="5.5" height={t.h} rx="1" fill={t.fill} />
            {t.lit.flatMap((row, r) =>
              row.map((on, c) => (
                <rect
                  key={`${r}-${c}`}
                  x={t.x + 1 + c * 2}
                  y={t.y + 2 + r * 3}
                  width="1.5"
                  height="1.5"
                  rx="0.3"
                  fill={on ? WINDOW_LIT : "var(--sw-night-900)"}
                  fillOpacity={on ? 1 : 0.45}
                />
              )),
            )}
          </g>
        ))}
        <ellipse cx="16" cy="34" rx="22" ry="12.5" fill="var(--sw-night-800)" />
        <ellipse cx="16" cy="34" rx="22" ry="12.5" stroke="var(--sw-cyan-400)" strokeWidth="1.8" />
      </g>
      <circle cx="16" cy="16" r="14" stroke="var(--sw-night-600)" strokeWidth="1.2" />
    </svg>
  );
}

export function Logo({ className, href = routes.home }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-xs font-display text-lg font-semibold",
        className,
      )}
    >
      <LogoMark />
      <span className="tracking-tight">{siteConfig.name}</span>
    </Link>
  );
}
