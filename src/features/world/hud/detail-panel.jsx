/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight, DoorOpen, ExternalLink, Footprints, Info, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DataSourceBadge } from "@/components/data-source-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatNumber } from "@/lib/utils";
import { useWorldStore } from "@/stores/world-store";
import { hasValue } from "@/types/common.js";

import { healthLabels } from "../encoding.js";
import { houseLabels } from "../engine/houses.js";
import { towerLabels } from "../engine/towers.js";
import { archetypeLabels, linkTypeLabels, pageTypeLabels } from "../labels.js";
import { cameraPose } from "../components/camera-state.js";
import { useWorldData } from "../world-context";

import { categoryOf, FindingsByCategory, LabMetrics, PageScores, PageScreens } from "./page-analysis";
import { useT } from "@/i18n/ui";
import { localizeFinding } from "@/i18n/rules-tr";

const healthTone = { healthy: "success", warning: "warning", critical: "danger", unknown: "unknown" };
const MAX_LINKS = 6;

/** Right-hand panel with everything known about the selected page. */
export function DetailPanel({ is3d = true, onStartWalk }) {
  const t = useT();
  const selected = useWorldStore((s) => s.selectedBuildingId);
  const open = useWorldStore((s) => s.detailPanelOpen);
  const lookup = useWorldData();
  const building = selected ? lookup.buildingById.get(selected) : null;
  const node = building ? lookup.nodeById.get(building.pageId) : null;

  return (
    <AnimatePresence>
      {open && node ? (
        <motion.aside
          key="detail"
          aria-label={t("Page details")}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="glass-strong pointer-events-auto absolute inset-x-2 bottom-2 z-20 flex max-h-[62dvh] flex-col overflow-hidden rounded-lg border border-line-strong shadow-lg sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-96"
        >
          <PanelBody node={node} building={building} is3d={is3d} onStartWalk={onStartWalk} />
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}

function PanelBody({ node, building, is3d, onStartWalk }) {
  const t = useT();
  const enterInterior = useWorldStore((s) => s.enterInterior);
  const viewMode = useWorldStore((s) => s.viewMode);
  const canWalk = is3d && Boolean(building.door) && viewMode !== "walk";
  // Explore page: fly to the entrance first, then step inside; the city pose is kept for the way back.
  const [entering, setEntering] = useState(false);
  const explore = (pageId) => {
    const cityPose = viewMode === "orbit" ? cameraPose() : null;
    if (viewMode !== "orbit" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      enterInterior(pageId, { cityPose });
      return;
    }
    setEntering(true);
    useWorldStore.getState().focusEntrance(`b:${pageId}`);
    setTimeout(() => {
      setEntering(false);
      enterInterior(pageId, { cityPose });
    }, 900);
  };
  const lookup = useWorldData();
  const close = useWorldStore((s) => s.clearSelection);
  const mode = useWorldStore((s) => s.mode);
  const headingRef = useRef(null);
  const [tab, setTab] = useState("analysis");
  const district = lookup.graphDistrictById.get(node.districtId);
  const isDemo = node.source === "demo";
  const m = node.metrics;

  // Move focus to the panel when a new page is selected from the keyboard.
  useEffect(() => {
    if (document.activeElement?.closest?.("[data-world-hud]"))
      headingRef.current?.focus({ preventScroll: true });
  }, [node.id]);

  const incoming = uniquePages(lookup.incoming.get(node.id) ?? [], (e) => e.sourcePageId, lookup);
  const outgoing = uniquePages(lookup.outgoing.get(node.id) ?? [], (e) => e.targetPageId, lookup);

  return (
    <>
      <header className="flex items-start gap-3 border-b border-line p-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <Badge tone="info">{t(pageTypeLabels[node.pageType])}</Badge>
            <Badge>{t(district?.name ?? "")}</Badge>
            <DataSourceBadge source={node.source} />
          </div>
          <h2 ref={headingRef} tabIndex={-1} className="text-xl leading-tight outline-none">
            {node.title ?? <span className="text-ink-400">{t("Untitled page")}</span>}
          </h2>
          <p className="mt-1.5 font-mono text-xs break-all text-cyan-300">{node.url}</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={close} aria-label={t("Close page details (Escape)")}>
          <X />
        </Button>
      </header>

      <PanelTabs
        tab={tab}
        setTab={setTab}
        findings={node.issues.filter((i) => !i.needsReview).length}
        links={incoming.length + outgoing.length}
      />

      <div
        className="flex-1 overflow-y-auto overscroll-contain p-4"
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
      >
        {tab === "analysis" ? (
          <>
            <CityRole buildingId={building.id} />
            <PageScores node={node} />
            {isDemo ? (
              <p className="mt-2 flex gap-1.5 text-xs text-violet-300">
                <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                {t("Demo values for a fictional site — not measurements of a real page.")}
              </p>
            ) : null}
            <LabMetrics node={node} />
            <PageScreens node={node} />
            <section className="mt-5" aria-labelledby="issues-heading">
              <h3
                id="issues-heading"
                className="mb-2 font-sans text-xs font-medium tracking-wider text-ink-400 uppercase"
              >
                {t("Findings")}
              </h3>
              <FindingsByCategory issues={node.issues} />
            </section>
            {mode === "accessibility" || node.issues.some((i) => categoryOf(i) === "accessibility") ? (
              <p className="mt-3 text-[11px] text-ink-400">
                {t(
                  "Accessibility results come from automated checks. They can't confirm WCAG conformance — keyboard, screen-reader and manual review are still needed.",
                )}
              </p>
            ) : null}
          </>
        ) : null}

        {tab === "page" ? (
          <>
            <div className="mb-4 flex items-center gap-2">
              <Badge tone={healthTone[node.health]}>{t(healthLabels[node.health])}</Badge>
              <span className="text-xs text-ink-400">
                {t(
                  houseLabels[building.archetype] ??
                    towerLabels[building.archetype] ??
                    archetypeLabels[building.archetype] ??
                    "",
                )}
              </span>
            </div>
            <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line text-center">
              <Stat label="HTTP" value={node.statusCode ?? "—"} danger={node.statusCode >= 400} />
              <Stat label={t("Depth")} value={node.depth ?? t("Unreachable")} small={node.depth === null} />
              <Stat label={t("Importance")} value={Math.round(node.importance * 100)} />
              <Stat label={t("Links in")} value={node.inDegree} />
              <Stat label={t("Links out")} value={node.outDegree} />
              <Stat label={t("External")} value={hasValue(m.externalLinks) ? m.externalLinks.value : "—"} />
              <Stat
                label={t("Words")}
                value={hasValue(m.wordCount) ? formatNumber(m.wordCount.value) : "—"}
              />
              <Stat label={t("Headings")} value={hasValue(m.headingCount) ? m.headingCount.value : "—"} />
              <Stat label={t("Images")} value={hasValue(m.imageCount) ? m.imageCount.value : "—"} />
            </dl>
            {hasValue(m.responseTimeMs) ? (
              <p className="mt-2 text-xs text-ink-400">
                {t("Server response:")}{" "}
                <span className="tabular text-ink-200">{Math.round(m.responseTimeMs.value)} ms</span>
              </p>
            ) : null}
            <h3 className="mt-5 mb-2 font-sans text-xs font-medium tracking-wider text-ink-400 uppercase">
              {t("Sections (rooms)")}
            </h3>
            <ul className="flex flex-col gap-1 text-sm">
              {node.sections.map((s) => (
                <li key={s.id} className="flex justify-between gap-2 text-ink-200">
                  <span className="truncate">{s.heading}</span>
                  <span className="tabular shrink-0 font-mono text-xs text-ink-400">
                    {s.kind === "content" ? `${s.wordCount} ${t("w")} · ` : ""}
                    {t("{n} links", { n: s.links.length })}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {tab === "links" ? (
          <>
            <LinkList
              kind="in"
              title={t("Linked from")}
              icon={ArrowDownLeft}
              items={incoming}
              tone="text-[#ffb36b]"
            />
            <LinkList
              kind="out"
              title={t("Links to")}
              icon={ArrowUpRight}
              items={outgoing}
              tone="text-cyan-300"
            />
          </>
        ) : null}

        <p className="mt-6 text-xs text-ink-400">
          {isDemo ? t("Demo snapshot") : t("Scanned")} {formatDate(lookup.meta.capturedAt, t.locale)}
        </p>
      </div>

      <footer className="flex flex-col gap-2 border-t border-line p-3">
        {is3d ? (
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => explore(node.id)}
              disabled={node.sections.length === 0 || entering}
            >
              <DoorOpen aria-hidden="true" />
              {entering ? t("Entering…") : t("Explore page")}
            </Button>
            {canWalk ? (
              <Button variant="secondary" className="flex-1" onClick={() => onStartWalk?.(node.id)}>
                <Footprints aria-hidden="true" />
                {t("Walk here")}
              </Button>
            ) : null}
          </div>
        ) : null}
        {isDemo ? (
          <>
            <Button variant="secondary" className="w-full" disabled aria-describedby="open-demo-note">
              <ExternalLink aria-hidden="true" />
              {t("Open original website")}
            </Button>
            <p id="open-demo-note" className="mt-2 text-center text-[11px] text-ink-400">
              {t("This demo site is fictional, so there is no live page to open.")}
            </p>
          </>
        ) : (
          <Button asChild variant="secondary" className="w-full">
            <a href={node.url} target="_blank" rel="noopener noreferrer nofollow">
              <ExternalLink aria-hidden="true" />
              {t("Open original website")}
            </a>
          </Button>
        )}
      </footer>
    </>
  );
}

function Stat({ label, value, danger = false, small = false }) {
  return (
    <div className="bg-night-850 px-2 py-2.5">
      <dt className="text-[10px] tracking-wider text-ink-400 uppercase">{label}</dt>
      <dd
        className={cn(
          "tabular mt-0.5 font-mono",
          small ? "text-xs leading-5 text-ink-400" : "text-base",
          danger && "text-danger",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function LinkList({ kind, title, icon: Icon, items, tone }) {
  const t = useT();
  const select = useWorldStore((s) => s.selectBuilding);
  if (items.length === 0) {
    return (
      <section className="mt-6">
        <h3 className="mb-2 font-sans text-xs font-medium tracking-wider text-ink-400 uppercase">
          {title} (0)
        </h3>
        <p className="text-sm text-ink-200">
          {kind === "in" ? t("No internal page links here.") : t("No internal links on this page.")}
        </p>
      </section>
    );
  }
  const shown = items.slice(0, MAX_LINKS);
  return (
    <section className="mt-6">
      <h3 className="mb-2 font-sans text-xs font-medium tracking-wider text-ink-400 uppercase">
        {title} ({items.length})
      </h3>
      <ul className="flex flex-col">
        {shown.map(({ node, types, broken }) => (
          <li key={node.id}>
            <button
              type="button"
              onClick={() => select(`b:${node.id}`)}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-night-700"
            >
              <Icon aria-hidden="true" className={cn("size-3.5 shrink-0", broken ? "text-danger" : tone)} />
              <span className="min-w-0 flex-1 truncate text-sm text-ink-50">{node.title ?? node.url}</span>
              <span className="shrink-0 text-[11px] text-ink-400">
                {broken ? t("Broken") : types.map((type) => t(linkTypeLabels[type])).join(", ")}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {items.length > MAX_LINKS ? (
        <p className="mt-1 px-2 text-xs text-ink-400">
          {t("+{n} more — mostly site-wide menu and footer links.", { n: items.length - MAX_LINKS })}
        </p>
      ) : null}
    </section>
  );
}

/** Group edges by the page on the other end; content links first, then by importance. */
function uniquePages(edges, otherId, lookup) {
  const byPage = new Map();
  for (const edge of edges) {
    const id = otherId(edge);
    const entry = byPage.get(id) ?? { node: lookup.nodeById.get(id), types: [], broken: false };
    if (!entry.types.includes(edge.linkType)) entry.types.push(edge.linkType);
    entry.broken ||= edge.isBroken;
    byPage.set(id, entry);
  }
  const weight = (e) =>
    e.broken ? 3 : e.types.includes("content") ? 2 : e.types.includes("breadcrumb") ? 1 : 0;
  return [...byPage.values()]
    .filter((e) => e.node)
    .sort((a, b) => weight(b) - weight(a) || b.node.importance - a.node.importance);
}

function formatDate(iso, locale = "en") {
  try {
    return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const TABS = [
  ["analysis", "Analysis"],
  ["page", "Page"],
  ["links", "Links"],
];

function PanelTabs({ tab, setTab, findings, links }) {
  const t = useT();
  const counts = { analysis: findings, links };
  const onKeyDown = (e) => {
    const i = TABS.findIndex(([k]) => k === tab);
    if (e.key === "ArrowRight") setTab(TABS[(i + 1) % TABS.length][0]);
    if (e.key === "ArrowLeft") setTab(TABS[(i - 1 + TABS.length) % TABS.length][0]);
  };
  return (
    <div
      role="tablist"
      aria-label={t("Page details")}
      onKeyDown={onKeyDown}
      className="flex gap-1 border-b border-line px-3"
    >
      {TABS.map(([key, label]) => (
        <button
          key={key}
          id={`tab-${key}`}
          type="button"
          role="tab"
          aria-selected={tab === key}
          aria-controls={`panel-${key}`}
          tabIndex={tab === key ? 0 : -1}
          onClick={() => setTab(key)}
          className={cn(
            "-mb-px border-b-2 px-2.5 py-2 text-xs font-medium",
            tab === key
              ? "border-electric-400 text-ink-50"
              : "border-transparent text-ink-400 hover:text-ink-200",
          )}
        >
          {t(label)}
          {counts[key] ? (
            <span className="tabular ml-1.5 font-mono text-[10px] text-ink-500">{counts[key]}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/** Why this building looks the way it does in the city: hub, construction site, outskirts. */
function CityRole({ buildingId }) {
  const t = useT();
  const { world, buildingById } = useWorldData();
  const b = buildingById.get(buildingId);
  const hub = world.hubs?.find((h) => h.buildingId === buildingId);
  const opp = world.opportunities?.find((o) => o.buildingId === buildingId);
  const outskirt = world.outskirts?.pageIds.includes(b?.pageId);
  if (!hub && !opp && !outskirt) return null;
  return (
    <ul className="mb-3 flex flex-col gap-1.5 text-xs">
      {hub ? (
        <li className="rounded-sm border border-cyan-400/40 bg-cyan-400/5 px-2.5 py-1.5 text-ink-200">
          <span className="font-medium text-cyan-300">{t("Transit hub")}</span> —{" "}
          {t("{n} pages link here, one of the {total} most linked-to pages.", {
            n: hub.inDegree,
            total: world.hubs.length,
          })}
        </li>
      ) : null}
      {opp ? (
        <li className="rounded-sm border border-[#f5a524]/40 bg-[#f5a524]/5 px-2.5 py-1.5 text-ink-200">
          <span className="font-medium text-[#f5a524]">
            {t("Construction site · opportunity #{n}", { n: opp.rank })}
          </span>{" "}
          —{" "}
          {t(
            opp.fixes === 1
              ? "{n} fixable finding on a page of this importance. Top: {top}."
              : "{n} fixable findings on a page of this importance. Top: {top}.",
            { n: opp.fixes, top: opp.top.map((f) => localizeFinding(f, t.locale).title).join(", ") },
          )}
        </li>
      ) : null}
      {outskirt ? (
        <li className="rounded-sm border border-danger/40 bg-danger/5 px-2.5 py-1.5 text-ink-200">
          <span className="font-medium text-danger">{t("Outskirts")}</span> —{" "}
          {t(
            "no crawled page links here, so it stands across the canal. Link to it from a related page to bring it into the city.",
          )}
        </li>
      ) : null}
    </ul>
  );
}
