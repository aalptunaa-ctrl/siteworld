/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { Accessibility, Activity, Building2, Gauge, Network, Search, Wrench } from "lucide-react";

import { cn } from "@/lib/utils";
import { useWorldStore } from "@/stores/world-store";
import { visualizationModes } from "@/types/world.js";

import { modeInfo } from "../encoding.js";
import { useT } from "@/i18n/ui";

const icons = {
  city: Building2,
  network: Network,
  health: Activity,
  technical: Wrench,
  seo: Search,
  accessibility: Accessibility,
  performance: Gauge,
};

/** Segmented control for the visualization mode (radio-group semantics). */
export function ModeSwitcher({ className }) {
  const t = useT();
  const mode = useWorldStore((s) => s.mode);
  const setMode = useWorldStore((s) => s.setMode);

  const onKeyDown = (event) => {
    const i = visualizationModes.indexOf(mode);
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setMode(visualizationModes[(i + 1) % visualizationModes.length]);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setMode(visualizationModes[(i - 1 + visualizationModes.length) % visualizationModes.length]);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={t("Visualization mode")}
      onKeyDown={onKeyDown}
      className={cn("glass flex rounded-sm border border-line-strong p-1", className)}
    >
      {visualizationModes.map((m) => {
        const Icon = icons[m];
        const active = m === mode;
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            title={t(modeInfo[m].description)}
            onClick={() => setMode(m)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-xs px-2.5 text-xs font-medium transition-colors",
              active
                ? "bg-electric-500 text-white shadow-sm"
                : "text-ink-200 hover:bg-night-700 hover:text-ink-50",
            )}
          >
            <Icon aria-hidden="true" className="size-3.5" />
            <span className={cn(active ? "inline" : "hidden lg:inline")}>{t(modeInfo[m].label)}</span>
          </button>
        );
      })}
    </div>
  );
}
