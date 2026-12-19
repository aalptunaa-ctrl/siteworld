/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { ArrowLeft, Footprints, Layers, ListTree, Settings2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DataSourceBadge } from "@/components/data-source-badge";
import { LogoMark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { useWorldStore } from "@/stores/world-store";

import { isStreetLayout, useWorldData } from "../world-context";

import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { useLocale } from "@/i18n/locale-store";

import { AmbiencePlayer } from "./ambience-toggle";
import { CameraControls } from "./camera-controls";
import { DetailPanel } from "./detail-panel";
import { DistrictPanel } from "./district-panel";
import { FilterPanel } from "./filter-panel";
import { ExplorerHud } from "../explorer/explorer-hud";
import { LayersPanel } from "./layers-panel";
import { Legend } from "./legend";
import { Minimap } from "./minimap";
import { ModeSwitcher } from "./mode-switcher";
import { SearchBox } from "./search-box";
import { WalkHud } from "./walk-hud";
import { useT } from "@/i18n/ui";

/**
 * Overlay UI for the world. The container ignores pointer events so the
 * city stays draggable everywhere except on the panels themselves.
 */
export function WorldHud({ searchRef, recommended, is3d, onExitInterior, onStartWalk }) {
  const viewMode = useWorldStore((s) => s.viewMode);

  return (
    <div data-world-hud className="pointer-events-none absolute inset-0 z-30 flex flex-col">
      <AmbiencePlayer />
      {viewMode === "interior" ? (
        <ExplorerHud onExit={onExitInterior} />
      ) : viewMode === "walk" ? (
        <>
          <WalkHud />
          <DetailPanel is3d onStartWalk={onStartWalk} />
        </>
      ) : (
        <OverviewHud searchRef={searchRef} recommended={recommended} is3d={is3d} onStartWalk={onStartWalk} />
      )}
    </div>
  );
}

function OverviewHud({ searchRef, recommended, is3d, onStartWalk }) {
  const t = useT();
  const { meta, source, world } = useWorldData();
  const wide = useMediaQuery("(min-width: 768px)", true);
  const [showDistricts, setShowDistricts] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  // Phones: the view controls fold behind one button so the city stays in sight.
  const [showTools, setShowTools] = useState(false);
  const tools = wide || showTools;
  const panelOpen = useWorldStore((s) => s.detailPanelOpen);
  const canWalk = is3d && isStreetLayout(world.layout);

  return (
    <>
      <header className="flex flex-wrap items-center gap-2 p-2 sm:gap-3 sm:p-4">
        <div className="glass pointer-events-auto flex min-w-0 items-center gap-2 rounded-sm border border-line-strong py-1 pr-3 pl-1 shadow-md">
          <Button asChild variant="ghost" size="icon-sm">
            <Link
              href={source === "scan" ? routes.scanProgress(meta.id) : routes.explore}
              aria-label={source === "scan" ? t("Back to scan details") : t("Back to demo worlds")}
            >
              <ArrowLeft />
            </Link>
          </Button>
          <Link href={routes.home} aria-label="SiteWorld home" className="hidden sm:block">
            <LogoMark className="size-6" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm leading-tight font-semibold">{meta.name}</h1>
            <p className="truncate font-mono text-[11px] text-ink-400">
              {meta.hostname} · {t("{n} pages", { n: world.buildings.length })}
            </p>
          </div>
          <DataSourceBadge source={source} className="ml-1" />
        </div>
        <div className="pointer-events-auto order-last w-full sm:order-none sm:mx-auto sm:w-auto sm:max-w-md sm:flex-1">
          <SearchBox inputRef={searchRef} />
        </div>
        <ModeSwitcher className="pointer-events-auto ml-auto sm:ml-0" />
      </header>

      <div className="flex flex-wrap items-start gap-2 px-2 sm:px-4">
        {wide ? null : (
          <Button
            variant="secondary"
            size="sm"
            className="glass pointer-events-auto"
            aria-expanded={showTools}
            onClick={() => setShowTools((v) => !v)}
          >
            <Settings2 aria-hidden="true" />
            {t("View")}
          </Button>
        )}
        {tools ? (
          <>
            <LayoutSwitch />
            <FilterPanel />
            {is3d ? <LayersPanel /> : null}
            <HudLanguage />
          </>
        ) : null}
        {wide || !showTools ? null : (
          <Button
            variant="secondary"
            size="sm"
            className="glass pointer-events-auto"
            aria-expanded={showDistricts}
            onClick={() => setShowDistricts((v) => !v)}
          >
            <ListTree aria-hidden="true" />
            {t("Districts")}
          </Button>
        )}
        {wide || !showTools ? null : (
          <Button
            variant="secondary"
            size="sm"
            className="glass pointer-events-auto"
            aria-expanded={showLegend}
            onClick={() => setShowLegend((v) => !v)}
          >
            <Layers aria-hidden="true" />
            {t("Legend")}
          </Button>
        )}
      </div>
      {wide || (showTools && showDistricts) ? (
        <div className="mt-2 px-2 sm:px-4">
          <DistrictPanel />
        </div>
      ) : null}

      <div className="mt-auto flex items-end justify-between gap-2 p-2 sm:p-4">
        <div>{wide || (showTools && showLegend) ? <Legend /> : null}</div>
        {canWalk && !panelOpen ? (
          <Button size="lg" className="pointer-events-auto shadow-glow" onClick={() => onStartWalk(null)}>
            <Footprints aria-hidden="true" />
            {t("Walk the streets")}
          </Button>
        ) : null}
        {/* Step aside for the detail panel on wide screens; it covers this corner. */}
        <div
          className={cn("transition-[margin] duration-200", panelOpen && (wide ? "mr-[25rem]" : "hidden"))}
        >
          <div className="flex flex-col items-end gap-2">
            {wide && is3d ? <Minimap /> : null}
            <CameraControls recommended={recommended} show3dControls={is3d} />
          </div>
        </div>
      </div>

      <DetailPanel is3d={is3d} onStartWalk={onStartWalk} />
      <CityProgress />
    </>
  );
}

/** EN / TR for the city interface; switches in place. */
function HudLanguage() {
  const locale = useLocale();
  const t = useT();
  return (
    <LanguageSwitcher
      locale={locale}
      label={t("Language")}
      navigate={false}
      className="glass pointer-events-auto h-8 items-center"
    />
  );
}

/** Large cities stream in chunk by chunk, from the landmark outward. */
function CityProgress() {
  const t = useT();
  const progress = useWorldStore((s) => s.cityProgress);
  if (progress >= 1) return null;
  return (
    <div
      role="status"
      className="glass pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 rounded-full border border-line-strong px-3 py-1 text-xs text-ink-200"
    >
      {t("Building the city… {p}%", { p: Math.round(progress * 100) })}
    </div>
  );
}

/** Town (walkable streets) or Districts (clustered overview). */
function LayoutSwitch() {
  const t = useT();
  const layout = useUiStore((s) => s.layoutPreference);
  const setLayout = useUiStore((s) => s.setLayoutPreference);
  const options = [
    ["street", t("Town")],
    ["metropolis", t("Metropolis")],
    ["organic", t("Districts")],
  ];
  return (
    <div
      role="radiogroup"
      aria-label={t("City layout")}
      className="glass pointer-events-auto flex rounded-sm border border-line-strong p-1"
    >
      {options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={layout === value}
          onClick={() => setLayout(value)}
          className={cn(
            "h-6 rounded-xs px-2.5 text-xs font-medium",
            layout === value ? "bg-night-600 text-ink-50" : "text-ink-200 hover:text-ink-50",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
