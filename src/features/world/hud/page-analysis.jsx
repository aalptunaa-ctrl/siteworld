/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { ChevronRight, Gauge, Image as ImageIcon, MonitorSmartphone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { hasValue } from "@/types/common.js";

import { seoScoreOf, technicalScoreOf } from "../encoding.js";
import { severityTone } from "../labels.js";
import { useOptionalWorldData } from "../world-context";
import { useT } from "@/i18n/ui";
import { localizeFinding } from "@/i18n/rules-tr";

/**
 * One page's analysis: category scores with their sources, lab metrics and
 * findings grouped by category. Used in the building panel and inside the
 * house. Demo pages (no stored analysis) show their demo findings only.
 */

export const ANALYSIS_CATEGORIES = [
  { key: "technical", label: "Technical", source: "Rules" },
  { key: "seo", label: "SEO", source: "Rules · crawler data" },
  { key: "performance", label: "Performance", source: "Lab · Chrome" },
  { key: "accessibility", label: "Accessibility", source: "axe-core" },
  { key: "security", label: "Security", source: "Headers · passive" },
  { key: "mobile", label: "Mobile", source: "6 viewports · Chrome" },
  { key: "content", label: "Content", source: "Text statistics" },
  { key: "ux", label: "UX", source: "Rules · layout" },
];

/** Demo fixtures use finer categories; fold them into the four analysis ones. */
const CATEGORY_OF = { http: "technical", links: "technical", structure: "technical", metadata: "seo" };
export const categoryOf = (issue) => CATEGORY_OF[issue.category] ?? issue.category;

const scoreTone = (s) =>
  s === null || s === undefined
    ? "text-ink-400"
    : s >= 90
      ? "text-success"
      : s >= 70
        ? "text-warning"
        : "text-danger";
const ringTone = (s) =>
  s === null || s === undefined
    ? "var(--sw-ink-500)"
    : s >= 90
      ? "var(--sw-success)"
      : s >= 70
        ? "var(--sw-warning)"
        : "var(--sw-danger)";

export function PageScores({ node, compact = false }) {
  const t = useT();
  const a = node.analysis;
  const scoreOf = (key) => {
    if (a) return a.scores?.[key] ?? null;
    // Demo pages: the same formula the SEO/Technical city modes use, on demo findings.
    if (key === "seo") return seoScoreOf(node);
    if (key === "technical") return technicalScoreOf(node);
    if (key === "accessibility")
      return hasValue(node.metrics.accessibilityScore) ? node.metrics.accessibilityScore.value : null;
    if (key === "performance")
      return hasValue(node.metrics.performanceScore) ? node.metrics.performanceScore.value : null;
    return null;
  };
  const reasonOf = (key) => {
    if (key === "accessibility") return a?.accessibility?.reason ?? node.metrics.accessibilityScore?.reason;
    if (key === "performance") return a?.performance?.mobile?.reason ?? node.metrics.performanceScore?.reason;
    if (node.source === "demo") return "Not scored for demo pages";
    if (key === "mobile") return a?.layout?.reason ?? "Not in the sample of pages measured at six viewports";
    return a ? "Not analyzed — crawled by an older version; scan again" : "Not analyzed yet";
  };
  const sourceOf = (c) => (!a && node.source === "demo" ? "Demo data" : c.source);
  return (
    <div
      className={cn(
        "grid grid-cols-4 gap-px overflow-hidden rounded-md border border-line bg-line",
        compact && "text-center",
      )}
    >
      {ANALYSIS_CATEGORIES.map((c) => {
        const score = scoreOf(c.key);
        return (
          <div
            key={c.key}
            className="flex flex-col items-center gap-1 bg-night-850 px-1 py-2.5"
            title={
              score === null ? t(reasonOf(c.key) ?? "") : `${t(c.label)} ${score}/100 — ${t(sourceOf(c))}`
            }
          >
            <ScoreRing score={score} />
            <span className="text-[10px] font-medium tracking-wider text-ink-200 uppercase">
              {t(c.label)}
            </span>
            <span className="text-center text-[10px] leading-tight text-ink-500">
              {score === null ? t("Not measured") : t(sourceOf(c))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ScoreRing({ score }) {
  const t = useT();
  const r = 17;
  const c = 2 * Math.PI * r;
  const value = score ?? 0;
  return (
    <span
      className="relative inline-flex size-11 items-center justify-center"
      role="img"
      aria-label={score === null ? t("Not measured") : t("{n} out of 100", { n: score })}
    >
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r={r} fill="none" stroke="var(--sw-night-700)" strokeWidth="3" />
        {score === null ? null : (
          <circle
            cx="20"
            cy="20"
            r={r}
            fill="none"
            stroke={ringTone(score)}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${(value / 100) * c} ${c}`}
          />
        )}
      </svg>
      <span className={cn("tabular font-mono text-sm font-medium", scoreTone(score))}>{score ?? "—"}</span>
    </span>
  );
}

/** Lab metrics of the page (mobile and desktop), when measured. */
export function LabMetrics({ node }) {
  const t = useT();
  const perf = node.analysis?.performance;
  const runs = ["mobile", "desktop"].filter((d) => perf?.[d]?.metrics);
  if (runs.length === 0) return null;
  const rows = [
    ["LCP", "lcp", (v) => `${(v / 1000).toFixed(2)} s`],
    ["FCP", "fcp", (v) => `${(v / 1000).toFixed(2)} s`],
    ["TBT", "tbt", (v) => `${v} ms`],
    ["CLS", "cls", (v) => v.toFixed(3)],
    ["TTFB", "ttfb", (v) => `${v} ms`],
  ];
  return (
    <section className="mt-4">
      <h3 className="mb-2 flex items-center gap-1.5 font-sans text-xs font-medium tracking-wider text-ink-400 uppercase">
        <Gauge aria-hidden="true" className="size-3.5" />
        {t("Lab measurements")}
      </h3>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-ink-500">
            <th className="py-1 text-left font-normal">{t("Metric")}</th>
            {runs.map((d) => (
              <th key={d} className="py-1 text-right font-normal capitalize">
                {t(d)} · {perf[d].score}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular font-mono text-ink-200">
          {rows.map(([label, key, fmt]) => (
            <tr key={key} className="border-t border-line">
              <td className="py-1 font-sans text-ink-400">{label}</td>
              {runs.map((d) => (
                <td key={d} className="py-1 text-right">
                  {perf[d].metrics[key] === null || perf[d].metrics[key] === undefined
                    ? "—"
                    : fmt(perf[d].metrics[key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-ink-500">
        {t("One lab run per profile on the scanning machine (mobile: 4× CPU, ~Slow 4G). Not field data.")}
      </p>
    </section>
  );
}

/** Findings grouped by category, each expandable to its evidence and fix. */
export function FindingsByCategory({ issues, emptyText = "No findings for this page." }) {
  const t = useT();
  const [showReview, setShowReview] = useState(false);
  const visible = issues.filter((i) => showReview || !i.needsReview);
  const review = issues.length - issues.filter((i) => !i.needsReview).length;
  const groups = ANALYSIS_CATEGORIES.map((c) => ({
    ...c,
    items: visible.filter((i) => categoryOf(i) === c.key),
  })).filter((g) => g.items.length > 0);

  return (
    <div>
      {groups.length === 0 ? <p className="text-sm text-ink-200">{t(emptyText)}</p> : null}
      <ul className="flex flex-col gap-2">
        {groups.map((g) => (
          <CategoryGroup key={g.key} group={g} />
        ))}
      </ul>
      {review > 0 ? (
        <label className="mt-2 flex items-center gap-2 text-[11px] text-ink-400">
          <input
            type="checkbox"
            checked={showReview}
            onChange={(e) => setShowReview(e.target.checked)}
            className="accent-electric-500"
          />
          {t(
            review === 1
              ? "Show {n} item that needs manual review"
              : "Show {n} items that need manual review",
            { n: review },
          )}
        </label>
      ) : null}
    </div>
  );
}

function CategoryGroup({ group }) {
  const t = useT();
  const [open, setOpen] = useState(true);
  const worst = ["critical", "serious", "moderate", "minor"].find((s) =>
    group.items.some((i) => i.severity === s && !i.needsReview),
  );
  return (
    <li className="overflow-hidden rounded-sm border border-line">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 bg-night-850 px-3 py-2 text-left"
      >
        <ChevronRight
          aria-hidden="true"
          className={cn("size-3.5 text-ink-400 transition-transform", open && "rotate-90")}
        />
        <span className="flex-1 text-sm font-medium text-ink-50">{t(group.label)}</span>
        {worst ? (
          <Badge tone={severityTone[worst]} className="capitalize">
            {t(worst)}
          </Badge>
        ) : null}
        <span className="tabular font-mono text-xs text-ink-400">{group.items.length}</span>
      </button>
      {open ? (
        <ul className="divide-y divide-line">
          {group.items.map((issue) => (
            <IssueRow key={issue.id} issue={issue} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

const detectedByLabel = { rule: "Rule", "axe-core": "axe-core", "browser-lab": "Lab (Chrome)", ai: "AI" };

function IssueRow({ issue }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const d = issue.evidenceDetail;
  const text = localizeFinding(issue, t.locale);
  return (
    <li className="bg-night-900/60">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-night-850"
      >
        <Badge
          tone={issue.needsReview ? "unknown" : severityTone[issue.severity]}
          className="mt-0.5 shrink-0 capitalize"
        >
          {issue.needsReview ? t("review") : t(issue.severity)}
        </Badge>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-ink-50">{text.title}</span>
          {issue.wcag?.length ? (
            <span className="block text-[11px] text-violet-300">WCAG {issue.wcag.join(", ")}</span>
          ) : null}
        </span>
        <ChevronRight
          aria-hidden="true"
          className={cn("mt-1 size-3.5 shrink-0 text-ink-500 transition-transform", open && "rotate-90")}
        />
      </button>
      {open ? (
        <div className="px-3 pb-3 pl-[4.25rem] text-xs">
          <p className="text-ink-200">{text.description}</p>
          {text.recommendation ? (
            <p className="mt-1.5 text-ink-50">
              <span className="text-success">{t("Fix:")} </span>
              {text.recommendation}
            </p>
          ) : null}
          {d?.value || d?.expected ? (
            <p className="mt-1.5 text-ink-200">
              {d.value}
              {d.expected ? (
                <span className="text-ink-400"> {t("(expected {v})", { v: d.expected })}</span>
              ) : null}
            </p>
          ) : null}
          {d?.nodes?.length ? (
            <ul className="mt-1.5 flex flex-col gap-1">
              {d.nodes.map((n, i) => (
                <li key={i}>
                  <code className="block font-mono text-[10px] text-violet-300">{n.target}</code>
                  <pre className="overflow-x-auto rounded-xs bg-night-950 px-1.5 py-1 font-mono text-[10px] whitespace-pre-wrap text-ink-400">
                    {n.html}
                  </pre>
                </li>
              ))}
            </ul>
          ) : d?.items?.length ? (
            <ul className="mt-1.5 flex flex-col gap-0.5 font-mono text-[10px] text-ink-400">
              {d.items.map((item, i) => (
                <li key={i} className="truncate">
                  {item}
                </li>
              ))}
            </ul>
          ) : issue.evidence ? (
            <pre className="mt-1.5 overflow-x-auto rounded-xs bg-night-950 px-1.5 py-1 font-mono text-[10px] whitespace-pre-wrap text-ink-400">
              {issue.evidence}
            </pre>
          ) : null}
          {d?.screenshot ? <EvidenceScreenshot id={d.screenshot} viewport={d.viewport} /> : null}
          <p className="mt-1.5 text-[10px] text-ink-500">
            {t(detectedByLabel[issue.detectedBy] ?? issue.detectedBy)}
            {issue.confidence !== undefined
              ? ` · ${t("confidence {n}%", { n: Math.round(issue.confidence * 100) })}`
              : ""}{" "}
            · {issue.ruleId}
          </p>
        </div>
      ) : null}
    </li>
  );
}

const screenshotUrl = (scanId, id) =>
  `/api/scans/${encodeURIComponent(scanId)}/artifacts/${encodeURIComponent(id)}`;

/** Screenshots of the page at the six viewports, when it was in the layout sample. */
export function PageScreens({ node }) {
  const t = useT();
  const world = useOptionalWorldData();
  const [open, setOpen] = useState(null);
  const layout = node.analysis?.layout;
  const scanId = world?.graph.siteId;
  const shots = (layout?.viewports ?? []).filter((v) => v.screenshot);
  if (!layout || !scanId) return null;
  return (
    <section className="mt-4">
      <h3 className="mb-2 flex items-center gap-1.5 font-sans text-xs font-medium tracking-wider text-ink-400 uppercase">
        <MonitorSmartphone aria-hidden="true" className="size-3.5" />
        {t("Six viewports")}
      </h3>
      {shots.length === 0 ? (
        <p className="text-xs text-ink-400">{t(layout.reason ?? "No screenshots were captured.")}</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {layout.viewports.map((v) => (
            <li key={v.id}>
              {v.screenshot ? (
                <button
                  type="button"
                  onClick={() => setOpen(v)}
                  className="group block w-full overflow-hidden rounded-xs border border-line bg-night-950 text-left focus-visible:outline-2 focus-visible:outline-electric-400"
                  aria-label={t("Open the {label} screenshot ({w}×{h})", {
                    label: t(v.label),
                    w: v.width,
                    h: v.height,
                  })}
                >
                  <span className="relative block aspect-[3/4] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- private API image, not optimizable */}
                    <img
                      src={screenshotUrl(scanId, v.screenshot)}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 size-full object-cover object-top transition-transform group-hover:scale-105"
                    />
                    {v.overflow ? (
                      <span className="absolute top-1 left-1 rounded-xs bg-danger/90 px-1 text-[9px] font-medium text-white">
                        {t("overflows")}
                      </span>
                    ) : null}
                  </span>
                  <span className="block px-1.5 py-1 text-[10px] leading-tight text-ink-200">
                    {t(v.label)}
                    <span className="block font-mono text-ink-500">
                      {v.width}×{v.height}
                    </span>
                  </span>
                </button>
              ) : (
                <div className="flex aspect-[3/4] items-center justify-center rounded-xs border border-dashed border-line p-1 text-center text-[10px] text-ink-500">
                  {t(v.label)}: {v.error ?? t("not captured")}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-[11px] text-ink-500">
        {t("Captured in Chrome on the scanning machine after load, top of the page, at 1× pixel density.")}
      </p>
      {open ? (
        <Lightbox
          src={screenshotUrl(scanId, open.screenshot)}
          caption={`${t(open.label)} — ${open.width}×${open.height}${open.overflow ? ` · ${t("page is {n}px wide", { n: open.scrollWidth })}` : ""}`}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </section>
  );
}

/** Thumbnail link to the screenshot a finding cites. */
function EvidenceScreenshot({ id, viewport }) {
  const t = useT();
  const world = useOptionalWorldData();
  const [open, setOpen] = useState(false);
  const scanId = world?.graph.siteId;
  if (!scanId) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-electric-300 hover:text-electric-400"
      >
        <ImageIcon aria-hidden="true" className="size-3" />
        {t("Screenshot")}
        {viewport ? ` (${viewport})` : ""}
      </button>
      {open ? (
        <Lightbox src={screenshotUrl(scanId, id)} caption={viewport ?? ""} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

function Lightbox({ src, caption, onClose }) {
  const t = useT();
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={caption || t("Screenshot")}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-2 bg-night-950/90 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        autoFocus
        className="absolute top-3 right-3 rounded-sm p-2 text-ink-200 hover:bg-night-800"
        aria-label={t("Close screenshot")}
      >
        <X className="size-5" />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element -- private API image */}
      <img
        src={src}
        alt={caption || t("Screenshot")}
        className="max-h-[85vh] max-w-full rounded-sm border border-line object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
      {caption ? <p className="text-xs text-ink-200">{caption}</p> : null}
    </div>,
    document.body,
  );
}
