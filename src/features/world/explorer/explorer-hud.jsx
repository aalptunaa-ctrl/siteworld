/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  ChevronRight,
  DoorOpen,
  ExternalLink,
  Eye,
  ImageIcon,
  RefreshCw,
  ScanSearch,
  X,
} from "lucide-react";
import { useState } from "react";

import { DataSourceBadge } from "@/components/data-source-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/ui";
import { localizeFinding } from "@/i18n/rules-tr";
import { cn, shortUrl } from "@/lib/utils";
import { contentApi } from "@/services/content-api";
import { useWorldStore } from "@/stores/world-store";

import { itemIndex, roomStats, sectionKinds } from "../engine/floor-plan.js";
import { normalizeUrl } from "../graph/url.js";
import { pageTypeLabels, severityTone } from "../labels.js";
import { useWorldData } from "../world-context";
import { PageScores } from "../hud/page-analysis";

import { statLines } from "./room-stats.js";
import { useBuilding } from "./use-building.js";

/**
 * Interface inside a building: back to the city, breadcrumbs, content /
 * analysis mode, extraction status, the floor selector (also opened from the
 * elevator), and the inspector for the item that was clicked.
 */
export function ExplorerHud({ onExit }) {
  const t = useT();
  const lookup = useWorldData();
  const pageId = useWorldStore((s) => s.interiorPageId);
  const floorIndex = useWorldStore((s) => s.interiorFloor);
  const roomId = useWorldStore((s) => s.selectedRoomId);
  const mode = useWorldStore((s) => s.interiorMode);
  const setMode = useWorldStore((s) => s.setInteriorMode);
  const inspectId = useWorldStore((s) => s.inspectItemId);
  const node = lookup.nodeById.get(pageId);
  const scanId = node?.source === "scan" ? lookup.graph.siteId : null;
  const { building, model, status, error, retry } = useBuilding(node, scanId);
  if (!node || !building) return null;
  const floor = building.floors[Math.min(floorIndex, building.floors.length - 1)];
  const room = floor.rooms.find((r) => r.id === roomId);
  const located = model.sections.reduce(
    (n, s) => n + s.findingIds.length + s.items.reduce((m, i) => m + (i.findingIds?.length ?? 0), 0),
    0,
  );

  return (
    <>
      <header className="flex flex-wrap items-start gap-2 p-2 sm:p-4">
        <div className="glass pointer-events-auto flex max-w-full min-w-0 items-center gap-2 rounded-sm border border-line-strong py-1.5 pr-3 pl-1.5 shadow-md">
          <Button size="sm" onClick={onExit}>
            <Building2 aria-hidden="true" />
            {t("Back to city")}
          </Button>
          <nav aria-label={t("Breadcrumb")} className="min-w-0">
            <ol className="flex min-w-0 items-center gap-1 text-xs text-ink-400">
              <li>{t("City")}</li>
              <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
              <li className="max-w-48 truncate text-ink-200">{node.title ?? shortUrl(node.url, 30)}</li>
              <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
              <li className="truncate text-ink-200">{floorName(floor, t)}</li>
              {room ? (
                <>
                  <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
                  <li className="max-w-40 truncate text-ink-50">
                    {room.title ?? t(sectionKinds[room.type]?.label ?? room.type)}
                  </li>
                </>
              ) : null}
            </ol>
          </nav>
        </div>
        <div
          role="radiogroup"
          aria-label={t("Interior mode")}
          className="glass pointer-events-auto ml-auto flex rounded-sm border border-line-strong p-1"
        >
          {[
            ["content", t("Content"), Eye],
            ["analysis", t("Analysis"), ScanSearch],
          ].map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              onClick={() => setMode(value)}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-xs px-2.5 text-xs font-medium",
                mode === value ? "bg-electric-500 text-white" : "text-ink-200 hover:text-ink-50",
              )}
            >
              <Icon aria-hidden="true" className="size-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 items-start justify-between gap-2 px-2 pb-2 sm:px-4 sm:pb-4">
        <BuildingPanel
          node={node}
          model={model}
          building={building}
          floor={floor}
          status={status}
          error={error}
          retry={retry}
          located={located}
        />
        <AnimatePresence>
          {inspectId ? (
            <Inspector key={inspectId} model={model} itemId={inspectId} node={node} scanId={scanId} />
          ) : mode === "analysis" ? (
            <PageFindings key="findings" node={node} model={model} />
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
}

function floorName(floor, t) {
  const n = floor.index === 0 ? t("Ground floor") : t("Floor {n}", { n: floor.index });
  return `${n} — ${floor.name ?? t(floor.label)}`;
}

function BuildingPanel({ node, model, building, floor, status, error, retry, located }) {
  const t = useT();
  const setFloor = useWorldStore((s) => s.setInteriorFloor);
  const selectRoom = useWorldStore((s) => s.selectRoom);
  const roomId = useWorldStore((s) => s.selectedRoomId);
  const elevatorOpen = useWorldStore((s) => s.elevatorOpen);
  const setElevatorOpen = useWorldStore((s) => s.setElevatorOpen);
  const counts = model.sections.reduce(
    (acc, s) => {
      for (const i of s.items) {
        if (i.type === "image" || (i.type === "card" && i.image)) acc.images++;
        if (["link", "button", "form", "faq", "video", "card"].includes(i.type)) acc.interactive++;
      }
      return acc;
    },
    { images: 0, interactive: 0 },
  );
  return (
    <aside
      aria-label={t("Building")}
      className="glass-strong pointer-events-auto flex max-h-full w-80 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-lg border border-line-strong shadow-lg"
    >
      <div className="border-b border-line p-3">
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          <Badge tone="info">{t(pageTypeLabels[node.pageType])}</Badge>
          <DataSourceBadge source={node.source} />
        </div>
        <h1 className="text-base leading-tight">{node.title ?? t("Untitled page")}</h1>
        <a
          href={node.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="mt-0.5 block truncate font-mono text-[11px] text-cyan-300 hover:underline"
        >
          {node.url}
        </a>
        {node.description ? (
          <p className="mt-1.5 line-clamp-3 text-xs text-ink-200">{node.description}</p>
        ) : null}
        <dl className="mt-2 grid grid-cols-4 gap-px overflow-hidden rounded-sm border border-line bg-line text-center">
          {[
            [t("Sections"), model.sections.length],
            [t("Floors"), building.floors.length],
            [t("Images"), building.structureOnly ? "—" : counts.images],
            [t("Interactive"), building.structureOnly ? "—" : counts.interactive],
          ].map(([label, value]) => (
            <div key={label} className="bg-night-850 px-1 py-1.5">
              <dt className="text-[9px] tracking-wider text-ink-400 uppercase">{label}</dt>
              <dd className="tabular font-mono text-sm text-ink-50">{value}</dd>
            </div>
          ))}
        </dl>
        <ExtractionStatus status={status} error={error} retry={retry} located={located} model={model} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        <div className="flex items-center justify-between px-1 pb-1.5">
          <h2 className="font-sans text-[11px] font-medium tracking-wider text-ink-400 uppercase">
            {elevatorOpen ? t("Elevator — choose a floor") : t("Floors")}
          </h2>
          {elevatorOpen ? (
            <button
              type="button"
              onClick={() => setElevatorOpen(false)}
              className="text-ink-400 hover:text-ink-50"
              aria-label={t("Close")}
            >
              <X className="size-3.5" />
            </button>
          ) : (
            <ArrowUpDown aria-hidden="true" className="size-3.5 text-ink-500" />
          )}
        </div>
        <ol
          className={cn(
            "flex flex-col-reverse gap-0.5 rounded-sm",
            elevatorOpen && "ring-1 ring-electric-400",
          )}
        >
          {building.floors.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                aria-current={f.index === floor.index ? "true" : undefined}
                onClick={() => setFloor(f.index)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm",
                  f.index === floor.index
                    ? "bg-electric-500/20 text-ink-50"
                    : "text-ink-200 hover:bg-night-800",
                )}
              >
                <span className="tabular w-6 shrink-0 font-mono text-[11px] text-ink-400">
                  {f.index === 0 ? "G" : f.index}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{f.name ?? t(f.label)}</span>
                  <span className="block text-[10px] text-ink-500">
                    {t(f.label)} · {t("{n} rooms", { n: f.rooms.length })}
                    {building.structureOnly ? "" : ` · ${t("{n} items", { n: f.itemCount })}`}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <h2 className="mt-3 px-1 pb-1.5 font-sans text-[11px] font-medium tracking-wider text-ink-400 uppercase">
          {t("Rooms on this floor")}
        </h2>
        <ul className="flex flex-col gap-0.5">
          {floor.rooms.map((r) => {
            const section = model.sections.find((s) => s.id === r.sectionId);
            return (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={r.id === roomId}
                  onClick={() => selectRoom(r.id === roomId ? null : r.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-sm px-2 py-1 text-left text-xs",
                    r.id === roomId ? "bg-night-700 text-ink-50" : "text-ink-200 hover:bg-night-800",
                  )}
                >
                  <DoorOpen aria-hidden="true" className="size-3.5 shrink-0 text-ink-400" />
                  <span className="min-w-0 flex-1 truncate">
                    {r.title ?? t(sectionKinds[section?.type]?.label ?? "Room")}
                    {r.part ? ` · ${r.part.index}/${r.part.of}` : ""}
                  </span>
                  <span className="tabular font-mono text-[10px] text-ink-500">{r.items.length || ""}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {roomId ? <RoomCard room={floor.rooms.find((r) => r.id === roomId)} model={model} /> : null}
        <SectionPreview model={model} floor={floor} />
      </div>
    </aside>
  );
}

function ExtractionStatus({ status, error, retry, located, model }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  if (status === "demo")
    return (
      <p className="mt-2 text-[11px] text-violet-300">
        {t("Fictional demo page: the building shows its structure only — there is no real content to read.")}
      </p>
    );
  if (status === "loading" || status === "queued" || status === "running" || status === "missing")
    return (
      <p className="mt-2 flex items-center gap-2 text-[11px] text-ink-200" role="status">
        <Spinner label="" className="[&>span:first-child]:size-3.5" />
        {t("Reading the page in a browser… the structure is shown until its content is ready.")}
      </p>
    );
  if (status === "failed")
    return (
      <div className="mt-2 rounded-sm border border-warning/40 p-2 text-[11px] text-warning" role="alert">
        <p className="flex gap-1.5">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {t(error ?? "Content extraction failed.")}
        </p>
        <Button
          size="sm"
          variant="secondary"
          className="mt-2"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await retry().finally(() => setBusy(false));
          }}
        >
          <RefreshCw aria-hidden="true" />
          {t("Retry extraction")}
        </Button>
      </div>
    );
  return (
    <p className="mt-2 text-[11px] text-ink-400">
      {t("Read from the rendered page. {n} findings are linked to the content they are about.", {
        n: located,
      })}
      {model.truncated ? ` ${t("Very long page: only the first 600 items were read.")}` : ""}
    </p>
  );
}

const itemLabel = (it, t) =>
  it.type === "screenshot"
    ? t("As on the website")
    : (it.title ??
      it.text ??
      it.question ??
      it.alt ??
      it.value ??
      (it.type === "form" ? t("Form · {n} fields", { n: it.fields.length }) : t(it.type)));

/** The selected room: what it holds, how it looks on the website, and its items. */
function RoomCard({ room, model }) {
  const t = useT();
  const lookup = useWorldData();
  const inspect = useWorldStore((s) => s.inspectItem);
  const mode = useWorldStore((s) => s.interiorMode);
  if (!room) return null;
  const section = model.sections.find((s) => s.id === room.sectionId);
  const lines = statLines(roomStats(room), t, mode === "analysis");
  const shot =
    section?.screenshot && room.items.some((i) => i.type === "screenshot") ? section.screenshot : null;
  return (
    <section
      className="mt-3 rounded-sm border border-line-strong bg-night-850/70 p-2.5"
      aria-label={t("Room details")}
    >
      <h3 className="text-sm text-ink-50">
        {room.title ?? t(sectionKinds[section?.type]?.label ?? "Room")}
        {room.part ? ` · ${room.part.index}/${room.part.of}` : ""}
      </h3>
      <p className="text-[11px] text-ink-400">{t(sectionKinds[section?.type]?.label ?? "Content")}</p>
      {lines.length ? <p className="mt-1.5 text-xs text-ink-200">{lines.join(" · ")}</p> : null}
      {shot ? (
        <button
          type="button"
          onClick={() => inspect(`${section.id}.shot`)}
          className="mt-2 block w-full overflow-hidden rounded-xs border border-line"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- private API image */}
          <img
            src={contentApi.artifactUrl(lookup.graph.siteId, shot)}
            alt={t("Screenshot of this section on the website")}
            className="max-h-40 w-full object-cover object-top"
            loading="lazy"
          />
        </button>
      ) : null}
      <ul className="mt-2 flex max-h-56 flex-col gap-0.5 overflow-y-auto">
        {room.items
          .filter((i) => i.type !== "screenshot")
          .map((it) => (
            <li key={it.id}>
              <button
                type="button"
                onClick={() => inspect(it.id)}
                className="flex w-full items-center gap-2 rounded-xs px-1.5 py-1 text-left text-[11px] text-ink-200 hover:bg-night-800 hover:text-ink-50"
              >
                <span className="w-14 shrink-0 font-mono text-[10px] text-ink-500">{t(it.type)}</span>
                <span className="min-w-0 flex-1 truncate">{String(itemLabel(it, t) ?? "")}</span>
                {it.findingIds?.length ? (
                  <span
                    className="size-1.5 shrink-0 rounded-full bg-warning"
                    aria-label={t("Has findings")}
                  />
                ) : null}
              </button>
            </li>
          ))}
      </ul>
    </section>
  );
}

/** The section as it looks on the website (screenshot taken during extraction). */
function SectionPreview({ model, floor }) {
  const t = useT();
  const lookup = useWorldData();
  const [open, setOpen] = useState(false);
  const sections = model.sections.filter((s) => floor.sectionIds.includes(s.id) && s.screenshot);
  if (!sections.length) return null;
  const scanId = lookup.graph.siteId;
  return (
    <div className="mt-3 px-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-[11px] text-electric-300 hover:underline"
      >
        <ImageIcon aria-hidden="true" className="size-3.5" />
        {open ? t("Hide how it looks on the website") : t("See how it looks on the website")}
      </button>
      {open
        ? sections.map((s) => (
            // eslint-disable-next-line @next/next/no-img-element -- private API image
            <img
              key={s.id}
              src={contentApi.artifactUrl(scanId, s.screenshot)}
              alt={t("Screenshot of this section on the website")}
              className="mt-1.5 w-full rounded-xs border border-line"
              loading="lazy"
            />
          ))
        : null}
    </div>
  );
}

// ── Inspector ───────────────────────────────────────────────────────────────

function Inspector({ model, itemId, node, scanId }) {
  const t = useT();
  const close = useWorldStore((s) => s.inspectItem);
  const entry = itemIndex(model).get(itemId);
  if (!entry) return null;
  const { item, section } = entry;
  const findings = (item.findingIds ?? []).map((id) => node.issues.find((i) => i.id === id)).filter(Boolean);
  const media = (src) => (scanId ? contentApi.mediaUrl(scanId, node.id, src) : null);
  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.2 }}
      aria-label={t("Content inspector")}
      className="glass-strong pointer-events-auto flex max-h-full w-96 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-lg border border-line-strong shadow-lg"
    >
      <header className="flex items-start gap-2 border-b border-line p-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] tracking-wider text-ink-400 uppercase">
            {t(sectionKinds[section.type]?.label ?? "Content")} · {t(item.type)}
          </p>
          <p className="truncate font-mono text-[10px] text-ink-500" title={item.selector}>
            {item.selector}
          </p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={() => close(null)} aria-label={t("Close")}>
          <X />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 text-sm text-ink-200">
        {item.type === "screenshot" ? (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element -- private API image */}
            <img
              src={contentApi.artifactUrl(scanId, item.artifact)}
              alt={t("Screenshot of this section on the website")}
              className="w-full rounded-xs border border-line"
            />
            <figcaption className="mt-1.5 text-xs text-ink-400">
              {t("The section as it looked when SiteWorld read the page (desktop, 1366 px wide).")}
            </figcaption>
            <LinkActions href={node.url} />
          </figure>
        ) : null}
        {item.type === "heading" ? <h2 className="text-lg text-ink-50">{item.text}</h2> : null}
        {item.type === "text" ? <p className="leading-relaxed whitespace-pre-wrap">{item.text}</p> : null}
        {item.type === "quote" ? (
          <blockquote className="border-l-2 border-electric-400 pl-3 italic">
            {item.text}
            {item.author ? (
              <footer className="mt-1 text-xs text-ink-400 not-italic">— {item.author}</footer>
            ) : null}
          </blockquote>
        ) : null}
        {item.type === "list" ? (
          <ul className={cn("flex flex-col gap-1 pl-4", item.ordered ? "list-decimal" : "list-disc")}>
            {item.items.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        ) : null}
        {item.type === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  {item.headers.map((h, i) => (
                    <th key={i} className="border-b border-line p-1 text-left text-ink-50">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {item.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((c, k) => (
                      <td key={k} className="border-b border-line p-1">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {item.type === "image" ? (
          <figure>
            {media(item.src) ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote page image via same-origin media route
              <img
                src={media(item.src)}
                alt={item.alt ?? ""}
                className="w-full rounded-xs border border-line"
              />
            ) : null}
            <figcaption className="mt-1.5 text-xs text-ink-400">
              {item.caption ? <span className="block text-ink-200">{item.caption}</span> : null}
              alt:{" "}
              {item.alt === null ? (
                <span className="text-danger">{t("missing")}</span>
              ) : item.alt === "" ? (
                t("empty (decorative)")
              ) : (
                item.alt
              )}
              {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
            </figcaption>
          </figure>
        ) : null}
        {item.type === "card" ? (
          <div>
            {item.image?.src && media(item.image.src) ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote page image via same-origin media route
              <img
                src={media(item.image.src)}
                alt={item.image.alt ?? ""}
                className="w-full rounded-xs border border-line"
              />
            ) : null}
            {item.title ? <h2 className="mt-2 text-lg text-ink-50">{item.title}</h2> : null}
            {item.price ? <p className="mt-1 font-mono text-base text-success">{item.price}</p> : null}
            {item.text ? <p className="mt-1.5">{item.text}</p> : null}
            {item.actions?.length ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {item.actions.map((a, i) => (
                  <li key={i}>
                    <Badge>{a.text}</Badge>
                  </li>
                ))}
              </ul>
            ) : null}
            <LinkActions href={item.href} />
          </div>
        ) : null}
        {item.type === "stat" ? (
          <p>
            <span className="block font-display text-4xl text-ink-50">{item.value}</span>
            {item.label}
          </p>
        ) : null}
        {item.type === "faq" ? (
          <div>
            <h2 className="text-base text-ink-50">{item.question}</h2>
            <p className="mt-2 leading-relaxed">{item.answer || t("No answer text on the page.")}</p>
          </div>
        ) : null}
        {item.type === "form" ? <FormStation form={item} /> : null}
        {item.type === "video" ? (
          <div>
            {item.poster && media(item.poster) ? (
              // eslint-disable-next-line @next/next/no-img-element -- poster via same-origin media route
              <img src={media(item.poster)} alt="" className="w-full rounded-xs border border-line" />
            ) : null}
            <p className="mt-2">{item.title ?? item.provider}</p>
            <LinkActions href={item.src} />
          </div>
        ) : null}
        {item.type === "link" || item.type === "button" ? (
          <div>
            <p className="text-base text-ink-50">{item.text}</p>
            {item.href ? (
              <p className="mt-1 font-mono text-xs break-all text-cyan-300">{item.href}</p>
            ) : (
              <p className="mt-1 text-xs text-ink-400">
                {t("A button without a link — it runs script on the page.")}
              </p>
            )}
            <LinkActions href={item.href} />
          </div>
        ) : null}

        {findings.length ? (
          <section className="mt-4 border-t border-line pt-3" aria-label={t("Findings on this element")}>
            <h3 className="mb-2 font-sans text-[11px] font-medium tracking-wider text-ink-400 uppercase">
              {t("Findings on this element")}
            </h3>
            <ul className="flex flex-col gap-2">
              {findings.map((f) => (
                <FindingCard key={f.id} finding={f} />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </motion.aside>
  );
}

/** Follow a link: into its building when the page is in the city, or to the website. */
function LinkActions({ href }) {
  const t = useT();
  const lookup = useWorldData();
  const enter = useWorldStore((s) => s.enterInterior);
  if (!href) return null;
  const n = normalizeUrl(href);
  const inCity = n ? lookup.graph.nodes.find((x) => x.normalizedUrl === n) : null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {inCity ? (
        <Button size="sm" onClick={() => enter(inCity.id)}>
          <DoorOpen aria-hidden="true" />
          {t("Enter that building")}
        </Button>
      ) : null}
      <Button asChild size="sm" variant="secondary">
        <a href={href} target="_blank" rel="noopener noreferrer nofollow">
          <ExternalLink aria-hidden="true" />
          {t("Open on the website")}
        </a>
      </Button>
    </div>
  );
}

function FindingCard({ finding: f }) {
  const t = useT();
  const text = localizeFinding(f, t.locale);
  const node = f.evidenceDetail?.nodes?.[0];
  return (
    <li className="rounded-sm border border-line bg-night-900/60 p-2.5 text-xs">
      <div className="flex items-start gap-2">
        <Badge tone={f.needsReview ? "unknown" : severityTone[f.severity]} className="shrink-0">
          {f.needsReview ? t("review") : t(f.severity)}
        </Badge>
        <span className="text-sm text-ink-50">{text.title}</span>
      </div>
      <p className="mt-1.5">{text.description}</p>
      {text.recommendation ? (
        <p className="mt-1.5 text-ink-50">
          <span className="text-success">{t("Fix:")}</span> {text.recommendation}
        </p>
      ) : null}
      {node ? (
        <>
          <code className="mt-1.5 block font-mono text-[10px] text-violet-300">{node.target}</code>
          <pre className="mt-0.5 overflow-x-auto rounded-xs bg-night-950 px-1.5 py-1 font-mono text-[10px] whitespace-pre-wrap text-ink-400">
            {node.html}
          </pre>
        </>
      ) : null}
      {f.wcag?.length ? <p className="mt-1 text-[10px] text-violet-300">WCAG {f.wcag.join(", ")}</p> : null}
    </li>
  );
}

/** Findings of the page that are not tied to one element (or couldn't be located). */
function PageFindings({ node, model }) {
  const t = useT();
  const linked = new Set(
    model.sections.flatMap((s) => [...s.findingIds, ...s.items.flatMap((i) => i.findingIds ?? [])]),
  );
  const rest = node.issues.filter((i) => !linked.has(i.id) && !i.needsReview);
  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      aria-label={t("Page findings")}
      className="glass-strong pointer-events-auto flex max-h-full w-96 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-lg border border-line-strong shadow-lg"
    >
      <div className="border-b border-line p-3">
        <h2 className="text-base">{t("Analysis mode")}</h2>
        <p className="mt-1 text-xs text-ink-400">
          {t(
            "Markers in the building point at the elements findings are about. Click one to inspect it. Findings about the whole page are listed here.",
          )}
        </p>
        <div className="mt-2">
          <PageScores node={node} />
        </div>
      </div>
      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-3">
        {rest.length === 0 ? <li className="text-sm text-ink-200">{t("No page-level findings.")}</li> : null}
        {rest.map((f) => (
          <FindingCard key={f.id} finding={f} />
        ))}
      </ul>
    </motion.aside>
  );
}

/** A form as an inspectable station: real fields and rules, no submission. */
function FormStation({ form }) {
  const t = useT();
  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-2">
      <p className="text-xs text-ink-400">
        {t("This is the page's form, rebuilt for inspection. Nothing you type is sent anywhere.")}
        {form.actionHost
          ? ` ${t("On the website it posts to {host} ({method}).", { host: form.actionHost, method: form.method.toUpperCase() })}`
          : ""}
      </p>
      {form.fields.map((f, i) => (
        <label key={i} className="flex flex-col gap-1 text-xs">
          <span className="text-ink-50">
            {f.label || f.name || f.type}
            {f.required ? <span className="text-danger"> *</span> : null}
            <span className="ml-1 font-mono text-[10px] text-ink-500">{f.type}</span>
          </span>
          {f.type === "select" ? (
            <select className="rounded-xs border border-line-strong bg-night-900 px-2 py-1 text-ink-50">
              {(f.options ?? []).map((o, k) => (
                <option key={k}>{o}</option>
              ))}
            </select>
          ) : f.type === "textarea" ? (
            <textarea
              placeholder={f.placeholder ?? ""}
              className="rounded-xs border border-line-strong bg-night-900 px-2 py-1 text-ink-50"
              rows={3}
            />
          ) : (
            <input
              type={
                ["checkbox", "radio", "email", "number", "tel", "url", "date"].includes(f.type)
                  ? f.type
                  : "text"
              }
              placeholder={f.placeholder ?? ""}
              required={f.required}
              pattern={f.pattern ?? undefined}
              minLength={f.minLength ?? undefined}
              maxLength={f.maxLength ?? undefined}
              className="rounded-xs border border-line-strong bg-night-900 px-2 py-1 text-ink-50"
            />
          )}
          {f.pattern || f.minLength || f.maxLength ? (
            <span className="text-[10px] text-ink-500">
              {[
                f.pattern && `pattern ${f.pattern}`,
                f.minLength && `min ${f.minLength}`,
                f.maxLength && `max ${f.maxLength}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          ) : null}
        </label>
      ))}
      {form.submitLabel ? (
        <Button size="sm" type="submit" disabled title={t("Submitting is disabled in SiteWorld.")}>
          {form.submitLabel}
        </Button>
      ) : null}
    </form>
  );
}
