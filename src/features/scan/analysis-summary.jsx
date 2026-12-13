/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";

import { cn } from "@/lib/utils";

import { analysisApi } from "./analysis-api.js";
import { useT } from "@/i18n/ui";

export const categoryInfo = {
  technical: { label: "Technical", source: "Rules on every crawled page" },
  seo: { label: "SEO", source: "Rules on every HTML page — crawler data, not search rankings" },
  performance: {
    label: "Performance",
    source: "Lab run in Chrome (mobile profile) — not field data, not Lighthouse",
  },
  accessibility: {
    label: "Accessibility",
    source: "Automated axe-core checks — not a WCAG conformance claim",
  },
  security: {
    label: "Security",
    source:
      'Passive checks of headers, cookies, TLS certificate, forms and library versions — no probing, and not a "secure" verdict',
  },
  mobile: {
    label: "Mobile",
    source: "Layout measured in Chrome at six viewports (360–1920 px) on a sample, with screenshots",
  },
  content: {
    label: "Content",
    source:
      "Deterministic text statistics (readability formulas for English and Turkish, sentence and paragraph length, near-duplicates)",
  },
  ux: { label: "UX", source: "Rules on every page plus overlay and sticky-bar checks on the phone layout" },
};

const scoreColor = (s) =>
  s === null || s === undefined
    ? "text-ink-400"
    : s >= 90
      ? "text-success"
      : s >= 70
        ? "text-warning"
        : "text-danger";

/** Health index and category scores with coverage and their sources. */
export function AnalysisSummary({ scanId, running }) {
  const t = useT();
  const query = useQuery({
    queryKey: ["scan-analysis", scanId],
    queryFn: ({ signal }) => analysisApi.summary(scanId, signal),
    refetchInterval: running ? 4000 : false,
  });
  const data = query.data;
  if (!data) return null;
  if (!data.analyzed) {
    return (
      <section className="mt-10 rounded-md border border-line bg-night-850/70 p-5">
        <h2 className="text-lg">{t("Analysis")}</h2>
        <p className="mt-1 text-sm text-ink-400">
          {data.stage === "analyzing"
            ? t(
                "Analyzing: running rules on every page, then accessibility and performance audits on a sample…",
              )
            : t("Analysis starts once crawling finishes.")}
        </p>
      </section>
    );
  }
  const { health, categories, counts, scoring } = data;
  return (
    <section className="mt-10" aria-labelledby="analysis-heading">
      <h2 id="analysis-heading" className="mb-3 text-lg">
        {t("Analysis")}
      </h2>
      <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
        <div className="bg-night-850 p-4 lg:row-span-2">
          <p className="text-[11px] tracking-wider text-ink-400 uppercase">{t("Health index")}</p>
          <p className={cn("tabular mt-1 font-display text-4xl font-semibold", scoreColor(health?.score))}>
            {health?.score ?? "—"}
          </p>
          <p className="mt-1 text-xs text-ink-400">
            {health?.missing?.length
              ? t("Without {list} (not measured)", {
                  list: health.missing.map((m) => t(categoryInfo[m]?.label ?? m)).join(", "),
                })
              : t("All categories measured")}
          </p>
        </div>
        {Object.entries(categoryInfo).map(([key, info]) => {
          const c = categories[key];
          const cov = c?.coverage;
          return (
            <div key={key} className="bg-night-850 p-4">
              <p className="text-[11px] tracking-wider text-ink-400 uppercase">{t(info.label)}</p>
              {c?.score === null || !c ? (
                <p className="mt-1 text-sm text-ink-400">{t("Not measured")}</p>
              ) : (
                <p className={cn("tabular mt-1 font-display text-3xl font-semibold", scoreColor(c.score))}>
                  {c.score}
                </p>
              )}
              <p className="mt-1 text-xs text-ink-400">
                {c?.score === null
                  ? t(c.reason ?? "")
                  : cov
                    ? t("{m} of {n} pages", { m: cov.measured, n: cov.total })
                    : null}
              </p>
              <p className="mt-1 text-[11px] text-ink-500">
                {t("{n} findings", { n: counts.byCategory[key]?.total ?? 0 })}
              </p>
            </div>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-col gap-1 text-xs text-ink-400">
        {Object.entries(categoryInfo).map(([key, info]) => (
          <li key={key} className="flex gap-1.5">
            <Info aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
            <span>
              <span className="text-ink-200">{t(info.label)}:</span> {t(info.source)}.
            </span>
          </li>
        ))}
      </ul>
      <details className="mt-3 text-xs text-ink-400">
        <summary className="cursor-pointer text-ink-200">
          {t("How scores are calculated (v{v})", { v: scoring.version })}
        </summary>
        <p className="mt-2">
          {t(
            "Technical, SEO, security, content, UX and mobile: each page starts at 100 and loses points once per rule that fails on it (critical {c}, serious {s}, moderate {m}, minor {mi}). The site score is the importance-weighted average of page scores minus site-wide findings (at most 30). Mobile is scored only on pages measured at the six viewports. Accessibility: average of axe-based page scores on the audited sample. Performance: average lab score (Lighthouse-style weighting of FCP, LCP, TBT and CLS) on the measured sample. The health index weights {weights}, using only categories that were measured. Items that need manual review never lower a score.",
            {
              c: scoring.deductions.critical,
              s: scoring.deductions.serious,
              m: scoring.deductions.moderate,
              mi: scoring.deductions.minor,
              weights: Object.entries(scoring.weights)
                .map(([k, w]) => `${t(categoryInfo[k]?.label ?? k)} ${Math.round(w * 100)}%`)
                .join(", "),
            },
          )}
        </p>
      </details>
      <Technologies technologies={data.technologies} tls={data.tls} />
    </section>
  );
}

const techCategoryLabel = {
  framework: "Framework",
  "javascript-library": "JavaScript library",
  "ui-framework": "UI framework",
  cms: "CMS",
  ecommerce: "E-commerce",
  "site-builder": "Site builder",
  marketing: "Marketing",
  analytics: "Analytics",
  "tag-manager": "Tag manager",
  advertising: "Advertising",
  "live-chat": "Live chat",
  security: "Security",
  consent: "Consent",
  font: "Fonts",
  "web-server": "Web server",
  cdn: "CDN",
  hosting: "Hosting",
  language: "Language",
};

/** Detected technologies with the signals behind each detection. */
function Technologies({ technologies, tls }) {
  const t = useT();
  if (!technologies) return null;
  return (
    <section className="mt-8" aria-labelledby="tech-heading">
      <h2 id="tech-heading" className="mb-1 text-lg">
        {t("Technologies")}
      </h2>
      <p className="mb-3 text-xs text-ink-400">
        {technologies.status === "measured"
          ? t(
              "Detected from response headers, cookie names, the generator tag, script and stylesheet URLs and HTML markers. Hover a row to see the signals.",
            )
          : t(technologies.reason ?? "")}
      </p>
      {technologies.items.length ? (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {technologies.items.map((tech) => (
            <li
              key={tech.name}
              className="rounded-md border border-line bg-night-850 px-3 py-2"
              title={tech.evidence.join("\n")}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm text-ink-50">
                  {tech.name}
                  {tech.version ? (
                    <span className="ml-1 font-mono text-xs text-ink-400">{tech.version}</span>
                  ) : null}
                </span>
                <span
                  className={cn(
                    "tabular font-mono text-[11px]",
                    tech.confidence >= 0.9
                      ? "text-success"
                      : tech.confidence >= 0.7
                        ? "text-ink-200"
                        : "text-warning",
                  )}
                >
                  {Math.round(tech.confidence * 100)}%
                </span>
              </div>
              <p className="text-[11px] text-ink-500">
                {t(techCategoryLabel[tech.category] ?? tech.category)} ·{" "}
                {t(tech.pages === 1 ? "{n} page" : "{n} pages", { n: tech.pages })}
              </p>
              <p className="mt-0.5 truncate font-mono text-[10px] text-ink-400">{tech.evidence[0]}</p>
            </li>
          ))}
        </ul>
      ) : technologies.status === "measured" ? (
        <p className="text-sm text-ink-200">{t("No known technology signatures matched.")}</p>
      ) : null}
      {tls ? (
        <p className="mt-3 text-xs text-ink-400">
          {t("TLS certificate: {issuer}, valid until {until} ({days} days), {protocol}", {
            issuer: tls.issuer ?? t("unknown issuer"),
            until: tls.validTo,
            days: tls.daysLeft,
            protocol: tls.protocol ?? t("unknown protocol"),
          })}
          {tls.authorized ? "" : ` — ${t("not trusted")}: ${tls.authorizationError}`}.
        </p>
      ) : null}
    </section>
  );
}
