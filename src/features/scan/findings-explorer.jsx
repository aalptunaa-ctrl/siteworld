/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { routes } from "@/config/routes";
import { cn, shortUrl } from "@/lib/utils";

import { analysisApi } from "./analysis-api.js";
import { categoryInfo } from "./analysis-summary";
import { useT } from "@/i18n/ui";
import { localizeFinding } from "@/i18n/rules-tr";

const severityTone = { critical: "danger", serious: "warning", moderate: "info", minor: "neutral" };
const sourceLabel = { measured: "Measured", rule: "Rule", estimate: "Estimate" };
const detectedLabel = { rule: "deterministic rule", "axe-core": "axe-core", "browser-lab": "Chrome lab run" };

/** Filterable, rule-grouped list of findings with their evidence. */
export function FindingsExplorer({ scanId, running }) {
  const t = useT();
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [q, setQ] = useState("");
  const [showReview, setShowReview] = useState(false);
  const deferredQ = useDeferredValue(q);

  const query = useQuery({
    queryKey: ["scan-findings", scanId, category, severity, deferredQ],
    queryFn: ({ signal }) =>
      analysisApi.findings(scanId, { category, severity, q: deferredQ.trim() }, signal),
    refetchInterval: running ? 5000 : false,
    placeholderData: (prev) => prev,
  });

  const groups = useMemo(() => {
    const map = new Map();
    for (const f of query.data ?? []) {
      if (f.needsReview && !showReview) continue;
      const g = map.get(f.ruleId) ?? {
        ruleId: f.ruleId,
        title: f.rule?.title ?? f.title,
        severity: f.severity,
        category: f.category,
        wcag: f.wcag,
        needsReview: f.needsReview,
        items: [],
      };
      g.items.push(f);
      map.set(f.ruleId, g);
    }
    return [...map.values()];
  }, [query.data, showReview]);

  const reviewCount = (query.data ?? []).filter((f) => f.needsReview).length;
  if (!query.data?.length && !category && !severity && !q) return null;

  return (
    <section className="mt-10" aria-labelledby="findings-heading">
      <h2 id="findings-heading" className="mb-3 text-lg">
        {t("Findings")}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label={t("Category")} className="flex flex-wrap gap-1">
          {[["", t("All")], ...Object.entries(categoryInfo).map(([k, v]) => [k, t(v.label)])].map(
            ([value, label]) => (
              <button
                key={value || "all"}
                type="button"
                role="radio"
                aria-checked={category === value}
                onClick={() => setCategory(value)}
                className={cn(
                  "rounded-xs border px-2.5 py-1 text-xs",
                  category === value
                    ? "border-electric-400 bg-electric-500/20 text-ink-50"
                    : "border-line-strong text-ink-200 hover:text-ink-50",
                )}
              >
                {label}
              </button>
            ),
          )}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-ink-400">
          {t("Severity")}
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="rounded-xs border border-line-strong bg-night-850 px-1.5 py-1 text-ink-50"
          >
            <option value="">{t("Any")}</option>
            <option value="critical">{t("Critical")}</option>
            <option value="serious">{t("Serious")}</option>
            <option value="moderate">{t("Moderate")}</option>
            <option value="minor">{t("Minor")}</option>
          </select>
        </label>
        <label className="relative ml-auto min-w-48 flex-1 sm:max-w-64">
          <span className="sr-only">{t("Search findings")}</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-ink-400"
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("Search rule, URL or WCAG (e.g. 1.4.3)")}
            className="h-8 w-full rounded-xs border border-line-strong bg-night-850 pr-2 pl-7 text-xs text-ink-50 placeholder:text-ink-400"
          />
        </label>
      </div>
      {reviewCount > 0 ? (
        <label className="mt-2 flex items-center gap-2 text-xs text-ink-400">
          <input
            type="checkbox"
            checked={showReview}
            onChange={(e) => setShowReview(e.target.checked)}
            className="accent-electric-500"
          />
          {t(
            reviewCount === 1
              ? "Show {n} item automated checks couldn't decide (need manual review)"
              : "Show {n} items automated checks couldn't decide (need manual review)",
            { n: reviewCount },
          )}
        </label>
      ) : null}

      {groups.length === 0 ? (
        <p className="mt-4 text-sm text-ink-400">{t("No findings match these filters.")}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-md border border-line">
          {groups.map((g) => (
            <RuleGroup key={g.ruleId} group={g} scanId={scanId} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RuleGroup({ group, scanId }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const first = group.items[0];
  const text = localizeFinding({ ...first, title: group.title }, t.locale);
  const pages = new Set(group.items.map((f) => f.pageId ?? "site")).size;
  return (
    <li className="bg-night-900/60">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-night-850"
      >
        <ChevronRight
          aria-hidden="true"
          className={cn("size-4 shrink-0 text-ink-400 transition-transform", open && "rotate-90")}
        />
        <Badge tone={group.needsReview ? "unknown" : severityTone[group.severity]} className="capitalize">
          {group.needsReview ? t("review") : t(group.severity)}
        </Badge>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-ink-50">{text.title}</span>
          <span className="block text-xs text-ink-400">
            {t(categoryInfo[group.category]?.label ?? group.category)}
            {group.wcag?.length ? ` · WCAG ${group.wcag.join(", ")}` : ""}
            {first.evidence?.bestPractice ? ` · ${t("best practice (no WCAG criterion)")}` : ""}
          </span>
        </span>
        <span className="tabular shrink-0 text-xs text-ink-400">
          {first.pageId ? t(pages === 1 ? "{n} page" : "{n} pages", { n: pages }) : t("site-wide")}
        </span>
      </button>
      {open ? (
        <div className="border-t border-line px-4 py-3 pl-11">
          <p className="text-sm text-ink-200">{text.description}</p>
          {text.recommendation ? (
            <p className="mt-2 text-sm text-ink-50">
              <span className="text-ink-400">{t("Fix:")} </span>
              {text.recommendation}
            </p>
          ) : null}
          <ul className="mt-3 flex flex-col gap-3">
            {group.items.slice(0, 50).map((f) => (
              <Evidence key={f.id} finding={f} scanId={scanId} />
            ))}
          </ul>
          {group.items.length > 50 ? (
            <p className="mt-2 text-xs text-ink-400">
              {t("+{n} more pages", { n: group.items.length - 50 })}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function Evidence({ finding: f, scanId }) {
  const t = useT();
  const e = f.evidence ?? {};
  return (
    <li className="rounded-sm border border-line bg-night-950/60 p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {f.pageUrl ? (
          <a
            href={f.pageUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="min-w-0 truncate font-mono text-xs text-cyan-300 hover:underline"
          >
            {shortUrl(f.pageUrl, 70)}
          </a>
        ) : (
          <span className="text-xs text-ink-400">{t("Site-wide")}</span>
        )}
        {f.pageId ? (
          <Link href={routes.world(scanId)} className="text-[11px] text-electric-300 hover:underline">
            {t("Open in 3D")}
          </Link>
        ) : null}
        <span className="ml-auto text-[11px] text-ink-500">
          {t(sourceLabel[f.source] ?? f.source)} · {t(detectedLabel[f.detectedBy] ?? f.detectedBy)} ·{" "}
          {t("confidence {n}%", { n: Math.round(f.confidence * 100) })}
        </span>
      </div>
      {e.value || e.expected ? (
        <p className="mt-1.5 text-xs text-ink-200">
          {e.value}
          {e.expected ? (
            <span className="text-ink-400"> {t("(expected {v})", { v: e.expected })}</span>
          ) : null}
        </p>
      ) : null}
      {e.nodes?.length ? (
        <ul className="mt-2 flex flex-col gap-1.5">
          {e.nodes.slice(0, 5).map((n, i) => (
            <li key={i}>
              <code className="block font-mono text-[11px] text-violet-300">{n.target}</code>
              <pre className="mt-0.5 overflow-x-auto rounded-xs bg-night-900 px-2 py-1 font-mono text-[11px] whitespace-pre-wrap text-ink-400">
                {n.html}
              </pre>
            </li>
          ))}
        </ul>
      ) : e.items?.length ? (
        <ul className="mt-1.5 flex flex-col gap-0.5 font-mono text-[11px] text-ink-400">
          {e.items.slice(0, 12).map((item, i) => (
            <li key={i} className="truncate">
              {item}
            </li>
          ))}
        </ul>
      ) : null}
      {e.html && !e.nodes ? (
        <pre className="mt-1.5 overflow-x-auto rounded-xs bg-night-900 px-2 py-1 font-mono text-[11px] text-ink-400">
          {e.html}
        </pre>
      ) : null}
    </li>
  );
}
