/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { districtColor } from "@/features/world/graph/classify.js";
import { palette } from "@/config/theme";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { useWorldStore } from "@/stores/world-store";

import { bandColors, bandLabels, healthColors, healthLabels, modeCounts, modeInfo } from "../encoding.js";
import { useWorldData } from "../world-context";
import { useT } from "@/i18n/ui";

/** Mode-specific key explaining what colors, sizes and lines mean. */
export function Legend() {
  const t = useT();
  const lookup = useWorldData();
  const mode = useWorldStore((s) => s.mode);
  const counts = modeCounts(mode, lookup.graph.nodes);
  const isDemo = lookup.source === "demo";
  const hidden = lookup.world.hiddenEdgeCount ?? 0;
  const layers = useUiStore((s) => s.layers);
  const { world } = lookup;
  const hasBoulevards = (world.streets ?? []).some((s) => s.kind === "boulevard");

  return (
    <section
      aria-label={t("{mode} legend", { mode: t(modeInfo[mode].label) })}
      className="glass pointer-events-auto w-72 rounded-md border border-line-strong p-3 text-xs shadow-md"
    >
      <h2 className="font-sans text-xs font-medium tracking-wider text-ink-50 uppercase">
        {t("{mode} view", { mode: t(modeInfo[mode].label) })}
      </h2>
      <p className="mt-1 text-ink-400">{t(modeInfo[mode].description)}</p>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {mode === "city"
          ? lookup.world.districts.map((d) => (
              <Swatch
                key={d.id}
                color={districtColor(d.colorKey)}
                label={d.name.replace(" District", "")}
                count={counts[d.id]}
              />
            ))
          : null}
        {mode === "health"
          ? Object.keys(healthColors).map((k) => (
              <Swatch key={k} color={healthColors[k]} label={healthLabels[k]} count={counts[k] ?? 0} />
            ))
          : null}
        {mode === "accessibility" || mode === "performance" || mode === "seo" || mode === "technical"
          ? Object.keys(bandColors).map((k) => (
              <Swatch key={k} color={bandColors[k]} label={bandLabels[k]} count={counts[k] ?? 0} />
            ))
          : null}
        {mode === "network" ? (
          <>
            <li className="col-span-2">
              <div
                className="h-1.5 rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${palette.night600}, ${palette.electric500}, ${palette.cyan400}, ${palette.ink50})`,
                }}
              />
              <div className="mt-1 flex justify-between text-ink-400">
                <span>{t("Few incoming links")}</span>
                <span>{t("Many")}</span>
              </div>
            </li>
            <Swatch color={palette.danger} label="No incoming links" count={counts.orphan ?? 0} />
          </>
        ) : null}
      </ul>
      <ul className="mt-3 flex flex-col gap-1 border-t border-line pt-2.5 text-ink-400">
        <LineKey color={palette.cyan400} label="Street — navigation hierarchy" />
        <LineKey color={palette.violet400} label="Arc — link inside page content" thin />
        <LineKey color={palette.danger} label="Dashed red — broken link" dashed />
        {mode === "city" || mode === "health" ? (
          <li className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-danger shadow-[0_0_6px_var(--sw-danger)]"
            />
            {t("Red light — critical issue · amber — serious")}
          </li>
        ) : null}
        {mode === "city" ? (
          <li>{t("Height = importance · footprint = content volume · dark = unreachable or orphan")}</li>
        ) : null}
        {hasBoulevards ? (
          <LineKey color="#ffc46b" label="Boulevard — street carrying the navigation menu" />
        ) : null}
        {layers.hubs && world.hubs?.length ? (
          <SymbolKey
            className="rounded-full border-2 border-cyan-400"
            label="Transit hub — most-linked pages"
          />
        ) : null}
        {layers.opportunities && world.opportunities?.length ? (
          <SymbolKey
            className="border border-dashed border-[#f5a524]"
            label="Scaffolding — fixable findings on an important page"
          />
        ) : null}
        {layers.roads ? (
          <SymbolKey className="h-1 bg-danger" label="Barrier — link to a page that returns an error" />
        ) : null}
        <SymbolKey
          className="size-2.5 rounded-full bg-ink-400/70 blur-[1px]"
          label="Smoke — the page itself returns an error"
        />
        {world.outskirts ? (
          <SymbolKey className="bg-[#16406a]" label="Island across the canal — pages nothing links to" />
        ) : null}
      </ul>
      {hidden > 0 ? (
        <p className="mt-2 text-ink-500">
          {t("{n} site-wide menu and footer links are counted but not drawn individually.", { n: hidden })}
        </p>
      ) : null}
      {mode === "accessibility" ? (
        <p className="mt-2 text-warning">
          {t("Automated checks can't prove WCAG conformance. Manual testing is still required.")}
        </p>
      ) : null}
      {isDemo && mode !== "city" && mode !== "network" ? (
        <p className="mt-2 text-violet-300">{t("Values are demo data for a fictional site.")}</p>
      ) : null}
    </section>
  );
}

function Swatch({ color, label, count }) {
  const t = useT();
  return (
    <li className="flex items-center gap-2 text-ink-200">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-xs" style={{ background: color }} />
      <span className="flex-1 leading-tight">{t(label)}</span>
      {count !== undefined ? <span className="tabular font-mono text-ink-400">{count}</span> : null}
    </li>
  );
}

function SymbolKey({ className, label }) {
  const t = useT();
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={cn("inline-block size-2.5 w-5 shrink-0", className)} />
      {t(label)}
    </li>
  );
}

function LineKey({ color, label, dashed = false, thin = false }) {
  const t = useT();
  return (
    <li className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className="w-5 shrink-0"
        style={{ borderTop: `${thin ? 1 : 2}px ${dashed ? "dashed" : "solid"} ${color}` }}
      />
      {t(label)}
    </li>
  );
}
