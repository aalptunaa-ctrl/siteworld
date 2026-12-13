/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { RULES } from "../analysis/catalog.js";
import { defaultArtifactRoot, readArtifact } from "../artifacts/store.js";
import { CATEGORIES, CATEGORY_WEIGHTS, DEDUCTION, SCORE_VERSION } from "../analysis/scoring.js";
import { findingCounts, listFindings, listMetrics } from "../db/analysis-repository.js";
import { getDb } from "../db/index.js";

import { requireScan } from "./scan-service.js";

/** Scores, coverage, counts and audit availability for a scan. */
export function getAnalysisSummary(scanId, { db = getDb() } = {}) {
  const scan = requireScan(scanId, { db });
  const siteMetrics = listMetrics(db, scanId, { pageId: null });
  const score = (key) => {
    const m = siteMetrics.find((x) => x.key === key);
    return m
      ? { score: m.value, status: m.status, reason: m.reason, source: m.source, ...(m.details ?? {}) }
      : null;
  };
  const counts = findingCounts(db, scanId);
  const bySeverity = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  const byCategory = Object.fromEntries(
    CATEGORIES.map((c) => [c, { total: 0, critical: 0, serious: 0, moderate: 0, minor: 0, needsReview: 0 }]),
  );
  for (const row of counts) {
    const c = (byCategory[row.category] ??= {
      total: 0,
      critical: 0,
      serious: 0,
      moderate: 0,
      minor: 0,
      needsReview: 0,
    });
    if (row.needsReview) c.needsReview += row.n;
    else {
      c.total += row.n;
      c[row.severity] += row.n;
      bySeverity[row.severity] += row.n;
    }
  }
  const audits = Object.fromEntries(
    ["accessibility", "performance", "mobile"].map((k) => {
      const m = siteMetrics.find((x) => x.key === `audit.${k}`);
      return [k, m ? { available: false, reason: m.reason } : { available: true }];
    }),
  );
  return {
    analyzed: siteMetrics.some((m) => m.key === "score.health"),
    stage: scan.stage,
    health: score("score.health"),
    categories: Object.fromEntries(CATEGORIES.map((c) => [c, score(`score.${c}`)])),
    counts: { bySeverity, byCategory },
    audits,
    scoring: { version: SCORE_VERSION, weights: CATEGORY_WEIGHTS, deductions: DEDUCTION },
    technologies: technologySummary(siteMetrics),
    tls: siteMetrics.find((m) => m.key === "security.tls")?.details ?? null,
  };
}

function technologySummary(siteMetrics) {
  const m = siteMetrics.find((x) => x.key === "technology.detected");
  if (!m) return null;
  return m.status === "measured"
    ? { status: "measured", source: m.source, items: m.details?.technologies ?? [] }
    : { status: "unavailable", reason: m.reason, items: [] };
}

export const findingsQuery = z.object({
  category: z.enum(CATEGORIES).optional(),
  severity: z.enum(["critical", "serious", "moderate", "minor"]).optional(),
  pageId: z.string().max(64).optional(),
  q: z.string().max(200).optional(),
});

export function getFindings(scanId, query, { db = getDb() } = {}) {
  requireScan(scanId, { db });
  const filters = findingsQuery.parse(query);
  return listFindings(db, scanId, filters).map((f) => ({
    ...f,
    rule: RULES[f.ruleId] ? { title: RULES[f.ruleId].title } : null,
  }));
}

/** A stored screenshot of a scan, or null. Ids are validated before any lookup. */
export function getArtifactFile(scanId, artifactId, { db = getDb(), root = defaultArtifactRoot() } = {}) {
  requireScan(scanId, { db });
  if (typeof artifactId !== "string" || !/^art_[\w-]{6,40}$/.test(artifactId)) return null;
  return readArtifact(db, root, scanId, artifactId);
}
