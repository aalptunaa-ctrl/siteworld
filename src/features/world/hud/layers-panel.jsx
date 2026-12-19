/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { Layers3, Moon, Sun, SunMoon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

import { useWorldData } from "../world-context";
import { useT } from "@/i18n/ui";

/**
 * City layers and lighting. Every layer states which data it draws; traffic
 * stays disabled until an analytics source is connected.
 */
export function LayersPanel() {
  const t = useT();
  const { world, graph, source } = useWorldData();
  const billboards = graph.nodes.filter((n) => n.thumbnail).length;
  const layers = useUiStore((s) => s.layers);
  const toggle = useUiStore((s) => s.toggleLayer);
  const timeOfDay = useUiStore((s) => s.timeOfDay);
  const setTimeOfDay = useUiStore((s) => s.setTimeOfDay);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef(null);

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

  const infra = world.infrastructure;
  const rows = [
    {
      key: "roads",
      label: t("Roads & links"),
      detail: t("{n} internal links drawn; dashed red = broken", { n: world.roads.length }),
    },
    { key: "labels", label: t("District signs"), detail: t("{n} districts", { n: world.districts.length }) },
    {
      key: "billboards",
      label: t("Site billboards"),
      detail:
        source === "scan"
          ? t("Real page screenshots; pages without one are captured as you fly closer")
          : billboards
            ? t("{n} buildings show their page's real look on a screen", { n: billboards })
            : t("Demo sites are fictional, so there is no real page to show"),
    },
    {
      key: "hubs",
      label: t("Transit hubs"),
      detail: world.hubs?.length
        ? t("{n} pages with the most incoming links", { n: world.hubs.length })
        : t("No page has enough incoming links"),
    },
    {
      key: "opportunities",
      label: t("Construction sites"),
      detail: world.opportunities?.length
        ? t("{n} important pages with fixable findings", { n: world.opportunities.length })
        : t("No fixable findings"),
    },
    {
      key: "underground",
      label: t("Infrastructure (underground)"),
      detail: infra
        ? t("Pile depth = HTML size, colour = server response ({m} of {n} measured)", {
            m: infra.measured,
            n: infra.piles.length,
          })
        : t("No data"),
    },
    { key: "pulses", label: t("Link pulses"), detail: t("Animated link direction — not visitor traffic") },
    {
      key: "traffic",
      label: t("Visitor traffic"),
      detail: world.hasTraffic
        ? t("Measured page-to-page transitions from the connected analytics source")
        : t("No analytics source connected. Traffic is never simulated."),
      disabled: !world.hasTraffic,
    },
  ];
  const activeCount = rows.filter((r) => layers[r.key] && !r.disabled).length;

  return (
    <div ref={ref} className="pointer-events-auto relative">
      <Button
        variant="secondary"
        size="sm"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="glass"
      >
        <Layers3 aria-hidden="true" />
        {t("Layers")}
        <span className="tabular rounded-xs bg-night-600 px-1.5 text-[11px] text-ink-200">{activeCount}</span>
      </Button>
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label={t("City layers")}
          className="glass-strong absolute top-full left-0 z-30 mt-2 w-80 rounded-md border border-line-strong p-4 shadow-lg"
        >
          <div
            role="radiogroup"
            aria-label={t("Time of day")}
            className="mb-3 flex rounded-sm border border-line-strong p-1"
          >
            {[
              ["night", t("Night"), Moon],
              ["day", t("Day"), Sun],
              ["cycle", t("Cycle"), SunMoon],
            ].map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={timeOfDay === value}
                onClick={() => setTimeOfDay(value)}
                className={cn(
                  "flex h-7 flex-1 items-center justify-center gap-1.5 rounded-xs text-xs font-medium",
                  timeOfDay === value ? "bg-night-600 text-ink-50" : "text-ink-200 hover:text-ink-50",
                )}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
          <ul className="flex flex-col gap-2">
            {rows.map((r) => (
              <li key={r.key}>
                <label
                  className={cn(
                    "flex items-start gap-2.5",
                    r.disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(layers[r.key]) && !r.disabled}
                    disabled={r.disabled}
                    onChange={() => toggle(r.key)}
                    className="mt-0.5 size-4 accent-electric-500"
                  />
                  <span>
                    <span className="block text-sm text-ink-50">{r.label}</span>
                    <span className="block text-[11px] leading-snug text-ink-400">{r.detail}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
