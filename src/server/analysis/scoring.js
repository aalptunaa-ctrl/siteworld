/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { SEVERITY_RANK } from "./catalog.js";

/**
 * Transparent scoring (version 2).
 *
 * Rule-based categories (technical, SEO, security, content, UX, mobile), per
 * page: 100 − Σ deduction(severity) over the distinct rules that fired on the
 * page (each rule counts once per page). Mobile is scored only on pages whose
 * layout was measured at the six viewports.
 * Site score per category: importance-weighted mean of page scores, minus
 * site-level findings (capped at 30). Manual-review findings never deduct.
 *
 * Accessibility: mean of axe-based page scores over the audited sample.
 * Performance: mean of lab scores (mobile, else desktop) over the measured sample.
 *
 * A category with no measured pages is unavailable — never 100. The overall
 * Website Health Index is the weighted mean of the categories that are
 * available, and lists the ones that are missing.
 */
export const SCORE_VERSION = 2;
export const DEDUCTION = { critical: 25, serious: 12, moderate: 6, minor: 2 };
export const SITE_DEDUCTION_CAP = 30;
export const CATEGORY_WEIGHTS = {
  technical: 0.2,
  seo: 0.2,
  performance: 0.15,
  accessibility: 0.15,
  security: 0.1,
  mobile: 0.1,
  content: 0.05,
  ux: 0.05,
};
export const CATEGORIES = Object.keys(CATEGORY_WEIGHTS);

export function deductionScore(findings) {
  const worst = new Map();
  for (const f of findings) {
    if (f.needsReview) continue;
    const prev = worst.get(f.ruleId);
    if (!prev || SEVERITY_RANK[f.severity] > SEVERITY_RANK[prev]) worst.set(f.ruleId, f.severity);
  }
  let score = 100;
  for (const severity of worst.values()) score -= DEDUCTION[severity];
  return Math.max(0, score);
}

/**
 * @param {{ pageScores: { pageId: string, score: number, weight: number }[], siteFindings?: object[], totalPages: number }} input
 */
export function siteScore({ pageScores, siteFindings = [], totalPages }) {
  if (pageScores.length === 0) return { score: null, coverage: { measured: 0, total: totalPages } };
  const weightSum = pageScores.reduce((s, p) => s + p.weight, 0) || 1;
  const mean = pageScores.reduce((s, p) => s + p.score * p.weight, 0) / weightSum;
  const siteDeduction = Math.min(
    SITE_DEDUCTION_CAP,
    siteFindings.filter((f) => !f.needsReview).reduce((s, f) => s + DEDUCTION[f.severity], 0),
  );
  return {
    score: Math.max(0, Math.round(mean - siteDeduction)),
    coverage: { measured: pageScores.length, total: totalPages },
    siteDeduction,
  };
}

export function healthIndex(categoryScores, weights = CATEGORY_WEIGHTS) {
  // Categories in the order of the weights, so "missing" reads the same everywhere.
  const entries = Object.keys(weights)
    .filter((k) => categoryScores[k])
    .map((k) => [k, categoryScores[k]]);
  const available = entries.filter(([, v]) => v.score !== null);
  const missing = entries.filter(([, v]) => v.score === null).map(([k]) => k);
  if (available.length === 0) return { score: null, missing };
  const w = available.reduce((s, [k]) => s + weights[k], 0);
  const score = available.reduce((s, [k, v]) => s + v.score * weights[k], 0) / w;
  return { score: Math.round(score), missing };
}
