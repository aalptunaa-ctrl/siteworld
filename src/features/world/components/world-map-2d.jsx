/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { districtColor } from "@/features/world/graph/classify.js";
import { useWorldStore } from "@/stores/world-store";

import { encodeBuilding } from "../encoding.js";
import { useInteractionState } from "../use-interaction-state.js";
import { useWorldData } from "../world-context";
import { useT } from "@/i18n/ui";

/**
 * Top-down SVG map of the same generated world, for devices without WebGL
 * or when the 3D view fails. Same data, same colors, same selection — only
 * the third dimension is gone (height is shown by building opacity).
 */
export function WorldMap2D({ notice }) {
  const t = useT();
  const lookup = useWorldData();
  const { world, maxInDegree } = lookup;
  const mode = useWorldStore((s) => s.mode);
  const select = useWorldStore((s) => s.selectBuilding);
  const hover = useWorldStore((s) => s.hoverBuilding);
  const clearSelection = useWorldStore((s) => s.clearSelection);
  const emphasis = useInteractionState();

  const pad = 6;
  const [minX, , minZ] = world.bounds.min;
  const [maxX, , maxZ] = world.bounds.max;
  const viewBox = `${minX - pad} ${minZ - pad} ${maxX - minX + pad * 2} ${maxZ - minZ + pad * 2}`;
  const maxHeight = Math.max(1, world.bounds.max[1]);

  return (
    <div className="relative size-full bg-night-950">
      <svg
        viewBox={viewBox}
        className="size-full"
        role="img"
        aria-label={t("Top-down map of {name}: {pages} pages in {districts} districts", {
          name: lookup.meta.name,
          pages: world.buildings.length,
          districts: world.districts.length,
        })}
        onClick={(e) => {
          if (e.target === e.currentTarget) clearSelection();
        }}
      >
        {world.districts.map((d) => (
          <g key={d.id}>
            <circle
              cx={d.center[0]}
              cy={d.center[1]}
              r={d.radius}
              fill={districtColor(d.colorKey)}
              fillOpacity={0.06}
              stroke={districtColor(d.colorKey)}
              strokeOpacity={0.4}
              strokeWidth={0.25}
            />
            <text
              x={d.center[0]}
              y={d.center[1] + d.radius + 2.6}
              textAnchor="middle"
              fontSize={2}
              fill="var(--sw-ink-200)"
              style={{ textTransform: "uppercase", letterSpacing: "0.08em" }}
            >
              {d.name}
            </text>
          </g>
        ))}
        {(world.streets ?? []).map((st) => (
          <line
            key={st.id}
            x1={st.start[0]}
            y1={st.start[1]}
            x2={st.end[0]}
            y2={st.end[1]}
            stroke="var(--sw-night-700)"
            strokeWidth={st.width}
            strokeLinecap="round"
          />
        ))}
        {world.plaza ? <circle cx={0} cy={0} r={world.plaza.radius} fill="var(--sw-night-800)" /> : null}
        {world.roads.map((road, i) =>
          road.kind === "street" ? (
            <polyline
              key={road.id}
              points={road.path.map((p) => `${p[0]},${p[2]}`).join(" ")}
              fill="none"
              stroke={road.isBroken ? "var(--sw-danger)" : "var(--sw-cyan-400)"}
              strokeDasharray={road.isBroken ? "0.6 0.5" : undefined}
              strokeOpacity={(0.25 + emphasis.roadHighlight[i] * 0.7) * (1 - emphasis.roadDim[i] * 0.8)}
              strokeWidth={0.22}
            />
          ) : null,
        )}
        {world.buildings.map((b, i) => {
          const node = lookup.nodeById.get(b.pageId);
          const district = lookup.districtById.get(b.districtId);
          const { hex } = encodeBuilding(mode, node, { maxInDegree, colorKey: district.colorKey });
          const opacity = (0.55 + 0.45 * (b.size[1] / maxHeight)) * (1 - emphasis.dim[i] * 0.75);
          return (
            <rect
              key={b.id}
              x={b.position[0] - b.size[0] / 2}
              y={b.position[2] - b.size[2] / 2}
              width={b.size[0]}
              height={b.size[2]}
              rx={0.15}
              fill={hex}
              fillOpacity={opacity}
              stroke={emphasis.highlight[i] > 0 ? "var(--sw-cyan-400)" : "var(--sw-line-strong)"}
              strokeWidth={emphasis.highlight[i] > 0 ? 0.3 : 0.08}
              transform={`rotate(${(-b.rotationY * 180) / Math.PI} ${b.position[0]} ${b.position[2]})`}
              className="cursor-pointer"
              onPointerEnter={() => hover(b.id)}
              onPointerLeave={() => hover(null)}
              onClick={() => select(b.id, { focus: false })}
            >
              <title>{node.title ?? node.url}</title>
            </rect>
          );
        })}
      </svg>
      {notice ? (
        <p className="glass absolute top-20 left-1/2 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-sm border border-line-strong px-3 py-2 text-center text-xs text-ink-200">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
