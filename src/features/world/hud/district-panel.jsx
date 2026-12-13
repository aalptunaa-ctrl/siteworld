/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { ChevronDown, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { districtColor } from "@/features/world/graph/classify.js";
import { cn } from "@/lib/utils";
import { useWorldStore } from "@/stores/world-store";

import { healthColors, healthLabels } from "../encoding.js";
import { pageTypeLabels } from "../labels.js";
import { useWorldData } from "../world-context";
import { useT } from "@/i18n/ui";

/** District list; a focused district expands into its statistics. */
export function DistrictPanel() {
  const t = useT();
  const lookup = useWorldData();
  const focused = useWorldStore((s) => s.focusedDistrictId);
  const focusDistrict = useWorldStore((s) => s.focusDistrict);
  const clearDistrict = useWorldStore((s) => s.clearDistrict);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section
      aria-label={t("Districts")}
      className="glass pointer-events-auto w-64 overflow-hidden rounded-md border border-line-strong shadow-md"
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-medium tracking-wider text-ink-400 uppercase hover:text-ink-50"
      >
        {t("Districts")}
        <ChevronDown
          aria-hidden="true"
          className={cn("size-4 transition-transform", collapsed && "-rotate-90")}
        />
      </button>
      {collapsed ? null : (
        <ul className="border-t border-line p-1">
          {lookup.world.districts.map((d) => {
            const active = d.id === focused;
            return (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => (active ? clearDistrict() : focusDistrict(d.id))}
                  aria-pressed={active}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm",
                    active ? "bg-night-700 text-ink-50" : "text-ink-200 hover:bg-night-800 hover:text-ink-50",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: districtColor(d.colorKey) }}
                  />
                  <span className="flex-1 truncate">{t(d.name)}</span>
                  <span className="tabular font-mono text-xs text-ink-400">{d.buildingIds.length}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {focused && !collapsed ? <DistrictStats id={focused} onClose={clearDistrict} /> : null}
    </section>
  );
}

function DistrictStats({ id, onClose }) {
  const t = useT();
  const lookup = useWorldData();
  const select = useWorldStore((s) => s.selectBuilding);
  const district = lookup.graphDistrictById.get(id);
  if (!district) return null;
  const nodes = district.pageIds.map((pid) => lookup.nodeById.get(pid));
  const health = { healthy: 0, warning: 0, critical: 0, unknown: 0 };
  for (const n of nodes) health[n.health]++;
  const top = [...nodes].sort((a, b) => b.importance - a.importance).slice(0, 5);
  const issues = nodes.reduce((sum, n) => sum + n.issues.length, 0);

  return (
    <div className="border-t border-line p-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base">{t(district.name)}</h3>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mt-1 -mr-1"
          onClick={onClose}
          aria-label={t("Leave district")}
        >
          <X />
        </Button>
      </div>
      <p className="mt-1 text-xs text-ink-400">{t(district.description)}</p>
      <div
        className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-night-800"
        role="img"
        aria-label={Object.entries(health)
          .map(([k, v]) => `${v} ${t(healthLabels[k])}`)
          .join(", ")}
      >
        {Object.entries(health).map(([k, v]) =>
          v > 0 ? (
            <span key={k} style={{ width: `${(v / nodes.length) * 100}%`, background: healthColors[k] }} />
          ) : null,
        )}
      </div>
      <p className="mt-1.5 text-xs text-ink-400">
        {t("{pages} pages · {findings} findings · {critical} critical", {
          pages: nodes.length,
          findings: issues,
          critical: health.critical,
        })}
      </p>
      <h4 className="mt-3 mb-1 font-sans text-[11px] font-medium tracking-wider text-ink-400 uppercase">
        {t("Most important pages")}
      </h4>
      <ul>
        {top.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => select(`b:${n.id}`)}
              className="flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-sm text-ink-200 hover:bg-night-800 hover:text-ink-50"
            >
              <span className="flex-1 truncate">{n.title ?? n.url}</span>
              <span className="shrink-0 text-[11px] text-ink-400">{t(pageTypeLabels[n.pageType])}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
