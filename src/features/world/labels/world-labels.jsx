/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { districtColor } from "@/features/world/graph/classify.js";
import { cn, shortUrl } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { useWorldStore } from "@/stores/world-store";

import { healthColors, healthLabels } from "../encoding.js";
import { pageTypeLabels } from "../labels.js";
import { useWorldData } from "../world-context";

import { useLabelAnchor } from "./use-label-anchor.js";
import { useT } from "@/i18n/ui";

/**
 * Every world-anchored label, rendered in the main React tree and
 * positioned by `LabelProjector`. Sits between the canvas and the HUD.
 */
export function WorldLabels() {
  const viewMode = useWorldStore((s) => s.viewMode);
  return (
    <div
      aria-hidden={viewMode === "walk" ? true : undefined}
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
    >
      {viewMode === "interior" ? null : <CityLabels walking={viewMode === "walk"} />}
    </div>
  );
}

const anchored = "absolute top-0 left-0 will-change-transform";

function CityLabels({ walking }) {
  const { world } = useWorldData();
  const layers = useUiStore((s) => s.layers);
  return (
    <>
      {/* At street level the HUD names the current street instead; signs would show through houses. */}
      {walking || !layers.labels
        ? null
        : world.districts.map((d) => <DistrictSign key={d.id} district={d} interactive />)}
      {walking || !layers.labels ? null : <OutskirtsSigns />}
      {layers.underground && world.infrastructure ? <CoreSign infra={world.infrastructure} /> : null}
      <HoverTooltip />
    </>
  );
}

const sign =
  "rounded-xs border bg-night-950/80 px-2 py-1 text-[11px] whitespace-nowrap text-ink-200 backdrop-blur-sm";

/** The island of unlinked pages and its one-way bridge. */
function OutskirtsSigns() {
  const t = useT();
  const { world } = useWorldData();
  const o = world.outskirts;
  const island = useLabelAnchor("outskirts", o?.labelPosition ?? [0, 0, 0]);
  const b = o?.bridges[0];
  const bridge = useLabelAnchor("bridge", b ? [(b.start[0] + b.end[0]) / 2, 2.2, b.start[1]] : [0, 0, 0]);
  if (!o) return null;
  return (
    <>
      <span ref={island} className={cn(anchored, sign, "border-danger/50")}>
        <span className="font-medium text-ink-50">{t("Outskirts")}</span> ·{" "}
        {t(o.pageIds.length === 1 ? "{n} page nothing links to" : "{n} pages nothing links to", {
          n: o.pageIds.length,
        })}
      </span>
      {b ? (
        <span ref={bridge} className={cn(anchored, sign, "border-[#f5a524]/60")}>
          {t("One-way bridge · {out} links out, {in} in", { out: b.linksOut, in: b.linksIn })}
        </span>
      ) : null}
    </>
  );
}

function CoreSign({ infra }) {
  const t = useT();
  const ref = useLabelAnchor("origin-core", [
    infra.core.position[0],
    infra.core.position[1] + 3,
    infra.core.position[2],
  ]);
  return (
    <div ref={ref} className={cn(anchored, sign, "w-56 border-electric-400/60 whitespace-normal")}>
      <p className="font-medium text-ink-50">{t("Origin server")}</p>
      <p className="text-[10px] text-ink-400">
        {infra.core.stack.length
          ? infra.core.stack.map((x) => `${x.name}${x.version ? ` ${x.version}` : ""}`).join(" · ")
          : t("Stack not detected")}
      </p>
      <p className="mt-0.5 text-[10px] text-ink-500">
        {t("Pile depth = HTML size · colour = server response ({m}/{n} measured)", {
          m: infra.measured,
          n: infra.piles.length,
        })}
      </p>
    </div>
  );
}

/** Where a district's name hangs: over its avenue, or on its disc rim. */
export function districtLabelPosition(d) {
  if (d.labelPosition) return d.labelPosition;
  const [cx, cz] = d.center;
  const dist = Math.hypot(cx, cz);
  const ux = dist > 0.01 ? cx / dist : 0;
  const uz = dist > 0.01 ? cz / dist : 1;
  return [cx + ux * d.radius * 0.92, 0.3, cz + uz * d.radius * 0.92];
}

function DistrictSign({ district, interactive }) {
  const t = useT();
  const focusDistrict = useWorldStore((s) => s.focusDistrict);
  const ref = useLabelAnchor(`district:${district.id}`, districtLabelPosition(district));
  const color = districtColor(district.colorKey);
  return (
    <button
      ref={ref}
      type="button"
      tabIndex={interactive ? 0 : -1}
      onClick={interactive ? () => focusDistrict(district.id) : undefined}
      className={cn(
        anchored,
        "rounded-xs border bg-night-950/75 px-2 py-1 text-[11px] font-medium tracking-wider whitespace-nowrap text-ink-200 uppercase backdrop-blur-sm transition-colors",
        interactive ? "pointer-events-auto hover:text-ink-50 focus-visible:text-ink-50" : "",
      )}
      style={{ borderColor: `${color}66` }}
      aria-label={t("Focus {name}, {n} pages", { name: t(district.name), n: district.buildingIds.length })}
    >
      <span
        aria-hidden="true"
        className="mr-1.5 inline-block size-1.5 rounded-full align-middle"
        style={{ background: color }}
      />
      {t(district.name)}
    </button>
  );
}

function HoverTooltip() {
  const hovered = useWorldStore((s) => s.hoveredBuildingId);
  const selected = useWorldStore((s) => s.selectedBuildingId);
  const lookup = useWorldData();
  const building = hovered && hovered !== selected ? lookup.buildingById.get(hovered) : null;
  const node = building ? lookup.nodeById.get(building.pageId) : null;
  if (!building || !node) return null;
  return <Tooltip key={building.id} building={building} node={node} />;
}

function Tooltip({ building, node }) {
  const t = useT();
  const ref = useLabelAnchor("hover", [building.position[0], building.size[1] + 1.2, building.position[2]]);
  return (
    <div
      ref={ref}
      className={cn(
        anchored,
        "glass-strong w-max max-w-64 rounded-sm border border-line-strong px-3 py-2 shadow-lg",
      )}
    >
      <p className="truncate text-sm font-medium text-ink-50">{node.title ?? t("Untitled page")}</p>
      <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-400">
        <span>{t(pageTypeLabels[node.pageType])}</span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full"
            style={{ background: healthColors[node.health] }}
          />
          {t(healthLabels[node.health])}
        </span>
      </p>
      <p className="mt-1 truncate font-mono text-[11px] text-cyan-300">{shortUrl(node.url, 40)}</p>
      <CityRoles buildingId={building.id} />
    </div>
  );
}

/** Hub / construction-site / outskirts role of a building, when it has one. */
function CityRoles({ buildingId }) {
  const t = useT();
  const { world, buildingById } = useWorldData();
  const b = buildingById.get(buildingId);
  const hub = world.hubs?.find((h) => h.buildingId === buildingId);
  const opp = world.opportunities?.find((o) => o.buildingId === buildingId);
  const outskirt = world.outskirts?.pageIds.includes(b?.pageId);
  if (!hub && !opp && !outskirt) return null;
  return (
    <ul className="mt-1.5 flex flex-col gap-0.5 border-t border-line pt-1.5 text-[11px]">
      {hub ? (
        <li className="text-cyan-300">{t("Transit hub · {n} pages link here", { n: hub.inDegree })}</li>
      ) : null}
      {opp ? (
        <li className="text-[#f5a524]">
          {t(
            opp.fixes === 1
              ? "Opportunity #{r} · {n} fixable finding"
              : "Opportunity #{r} · {n} fixable findings",
            {
              r: opp.rank,
              n: opp.fixes,
            },
          )}
        </li>
      ) : null}
      {outskirt ? <li className="text-danger">{t("Outskirts · no page links here")}</li> : null}
    </ul>
  );
}
