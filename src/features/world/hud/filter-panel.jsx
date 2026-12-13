/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWorldStore } from "@/stores/world-store";
import { healthStatuses } from "@/types/website.js";

import { healthLabels, modeInfo, SCORE_CATEGORIES } from "../encoding.js";
import { hasActiveFilters } from "../filters.js";
import { pageTypeLabels } from "../labels.js";
import { useInteractionState } from "../use-interaction-state.js";
import { useWorldData } from "../world-context";
import { useT } from "@/i18n/ui";

/** Filter popover: district, page type, health, category score, importance, depth, broken links. */
export function FilterPanel() {
  const t = useT();
  const lookup = useWorldData();
  const filters = useWorldStore((s) => s.filters);
  const setFilters = useWorldStore((s) => s.setFilters);
  const resetFilters = useWorldStore((s) => s.resetFilters);
  const { matchCount } = useInteractionState();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef(null);
  const active = hasActiveFilters(filters);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const pageTypes = [...new Set(lookup.graph.nodes.map((n) => n.pageType))];
  const maxDepth = Math.max(0, ...lookup.graph.nodes.map((n) => n.depth ?? 0));
  const toggle = (key, value) => {
    const list = filters[key];
    setFilters({ [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  };

  return (
    <div ref={ref} className="pointer-events-auto relative">
      <Button
        variant="secondary"
        size="sm"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cn("glass", active && "border-electric-400/70")}
      >
        <SlidersHorizontal aria-hidden="true" />
        {t("Filters")}
        {active ? (
          <span className="tabular rounded-xs bg-electric-500 px-1.5 text-[11px] text-white">
            {matchCount}
          </span>
        ) : null}
      </Button>
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label={t("Filter pages")}
          className="glass-strong absolute top-full left-0 z-30 mt-2 w-72 rounded-md border border-line-strong p-4 shadow-lg"
        >
          <FilterGroup label={t("District")}>
            {lookup.world.districts.map((d) => (
              <Chip
                key={d.id}
                pressed={filters.districts.includes(d.id)}
                onClick={() => toggle("districts", d.id)}
              >
                {t(d.name.replace(" District", ""))}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label={t("Page type")}>
            {pageTypes.map((type) => (
              <Chip
                key={type}
                pressed={filters.pageTypes.includes(type)}
                onClick={() => toggle("pageTypes", type)}
              >
                {t(pageTypeLabels[type])}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label={t("Health")}>
            {healthStatuses.map((h) => (
              <Chip key={h} pressed={filters.health.includes(h)} onClick={() => toggle("health", h)}>
                {t(healthLabels[h])}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label={t("Score at most")}>
            {SCORE_CATEGORIES.map((c) => (
              <Chip
                key={c}
                pressed={filters.scoreCategory === c}
                onClick={() =>
                  setFilters({
                    scoreCategory: filters.scoreCategory === c ? null : c,
                    maxScore: filters.scoreCategory === c ? 100 : Math.min(filters.maxScore, 89),
                  })
                }
              >
                {t(modeInfo[c].label)}
              </Chip>
            ))}
          </FilterGroup>
          {filters.scoreCategory ? (
            <label className="-mt-1 mb-2 block text-xs text-ink-400">
              {t("{category} score ≤", { category: t(modeInfo[filters.scoreCategory].label) })}{" "}
              <span className="tabular text-ink-50">{filters.maxScore}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={filters.maxScore}
                onChange={(e) => setFilters({ maxScore: Number(e.target.value) })}
                className="mt-1 w-full accent-electric-500"
              />
              <span className="mt-0.5 block text-[11px] text-ink-500">
                {t("Pages without a measurement are hidden.")}
              </span>
            </label>
          ) : null}
          <label className="mt-4 block text-xs text-ink-400">
            {t("Minimum importance:")}{" "}
            <span className="tabular text-ink-50">{Math.round(filters.minImportance * 100)}</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(filters.minImportance * 100)}
              onChange={(e) => setFilters({ minImportance: Number(e.target.value) / 100 })}
              className="mt-1 w-full accent-electric-500"
            />
          </label>
          <label className="mt-3 block text-xs text-ink-400">
            {t("Maximum depth:")} <span className="tabular text-ink-50">{filters.maxDepth ?? t("Any")}</span>
            <input
              type="range"
              min={0}
              max={maxDepth + 1}
              value={filters.maxDepth ?? maxDepth + 1}
              onChange={(e) => {
                const v = Number(e.target.value);
                setFilters({ maxDepth: v > maxDepth ? null : v });
              }}
              className="mt-1 w-full accent-electric-500"
            />
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm text-ink-200">
            <input
              type="checkbox"
              checked={filters.brokenLinksOnly}
              onChange={(e) => setFilters({ brokenLinksOnly: e.target.checked })}
              className="size-4 accent-electric-500"
            />
            {t("Only pages with broken links")}
          </label>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
            <span className="text-xs text-ink-400" aria-live="polite">
              {active
                ? t("{n} of {total} pages match", { n: matchCount, total: lookup.graph.nodes.length })
                : t("Showing all pages")}
            </span>
            <Button variant="ghost" size="sm" onClick={resetFilters} disabled={!active}>
              {t("Reset")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FilterGroup({ label, children }) {
  return (
    <fieldset className="mb-3">
      <legend className="mb-1.5 text-[11px] font-medium tracking-wider text-ink-400 uppercase">
        {label}
      </legend>
      <div className="flex flex-wrap gap-1">{children}</div>
    </fieldset>
  );
}

function Chip({ pressed, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "rounded-xs border px-2 py-1 text-xs transition-colors",
        pressed
          ? "border-electric-400 bg-electric-500/20 text-ink-50"
          : "border-line-strong text-ink-200 hover:border-electric-400/50 hover:text-ink-50",
      )}
    >
      {children}
    </button>
  );
}
