/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { analyzeSnapshot } from "@/features/analysis/rules.js";
import { measured, unavailable } from "@/types/common.js";

import { thumbnailArtifacts } from "../artifacts/store.js";
import { listFindings, listMetrics } from "../db/analysis-repository.js";
import { frontierRows, getScan, listLinks, listPages } from "../db/scan-repository.js";

const NOT_YET = "Not measured in this scan yet.";

/**
 * A scan's pages and links as a `SiteSnapshot` — the same contract the demo
 * fixtures produce — so the graph builder and the 3D town render a real scan
 * with no changes. Works on a running scan too (partial snapshot).
 *
 * @returns {import("@/types/website.js").SiteSnapshot | null} null when the start page isn't fetched yet.
 */
export function buildScanSnapshot(db, scanId, { withIssues = true } = {}) {
  const scan = getScan(db, scanId);
  if (!scan?.rootUrl) return null;
  const pages = listPages(db, scanId);

  // Pages worth showing: HTML documents and URLs that failed or returned errors.
  // Non-HTML resources (PDFs, images) stay out of the town.
  const included = pages.filter((p) => p.is_html || p.status_code === null || p.status_code >= 400);
  const byNormalized = new Map(included.map((p) => [p.normalized_url, p.id]));
  if (!byNormalized.has(scan.rootUrl)) return null;
  // Links to a URL that redirected resolve to the page it redirected to.
  for (const f of frontierRows(db, scanId)) {
    if (f.resolved_url && byNormalized.has(f.resolved_url) && !byNormalized.has(f.normalized_url)) {
      byNormalized.set(f.normalized_url, byNormalized.get(f.resolved_url));
    }
  }
  const includedIds = new Set(included.map((p) => p.id));

  const snapshotPages = included.map((p) => {
    const at = p.fetched_at;
    const m = (value) =>
      p.is_html && value !== null && value !== undefined
        ? measured(value, at)
        : unavailable("Not an HTML page.");
    return {
      id: p.id,
      url: p.final_url,
      title: p.title,
      description: p.description,
      statusCode: p.status_code,
      contentLength: p.bytes,
      language: p.lang,
      metrics: {
        wordCount: m(p.word_count),
        headingCount: m(p.heading_count),
        h1Count: m(p.h1_count),
        imageCount: m(p.image_count),
        imagesMissingAlt: m(p.images_missing_alt),
        externalLinks: m(p.external_links),
        responseTimeMs:
          p.response_ms !== null ? measured(p.response_ms, at) : unavailable("The request did not complete."),
        accessibilityScore: unavailable(NOT_YET),
        performanceScore: unavailable(NOT_YET),
      },
      sections: (p.sections ?? []).map((s, i) => ({
        id: `${p.id}#${i}`,
        heading: s.heading,
        kind: s.kind,
        wordCount: s.wordCount,
        imageCount: s.imageCount,
        linkIds: s.links.map((ordinal) => `${p.id}:${ordinal}`),
      })),
      source: "scan",
    };
  });

  const links = listLinks(db, scanId)
    .filter((l) => includedIds.has(l.source_page_id))
    .map((l) => ({
      id: `${l.source_page_id}:${l.ordinal}`,
      sourcePageId: l.source_page_id,
      targetPageId: l.is_internal ? (byNormalized.get(l.target_normalized) ?? null) : null,
      targetUrl: l.target_url,
      anchorText: l.anchor,
      linkType: l.link_type,
    }));

  const snapshot = {
    siteId: scan.id,
    name: scan.host,
    rootUrl: scan.rootUrl,
    description: `Scanned from ${scan.requestedUrl}`,
    capturedAt: scan.completedAt ?? scan.updatedAt,
    pages: snapshotPages,
    links,
    issues: [],
    source: "scan",
  };
  if (!withIssues) return snapshot;

  // After analysis, the world shows the stored findings and measured scores;
  // while the scan is still crawling, the quick rule set stands in.
  const stored = listFindings(db, scanId).filter((f) => f.pageId && includedIds.has(f.pageId));
  if (stored.length > 0 || scan.stage === "completed") {
    snapshot.issues = stored.map((f) => ({
      id: f.id,
      pageId: f.pageId,
      category: f.category,
      severity: f.needsReview ? "minor" : f.severity,
      ruleId: f.ruleId,
      title: f.title,
      description: f.description,
      detectedBy: f.detectedBy,
      evidence: evidenceText(f.evidence),
      evidenceDetail: compactEvidence(f.evidence),
      confidence: f.confidence,
      findingSource: f.source,
      wcag: f.wcag ?? undefined,
      recommendation: f.recommendation,
      needsReview: f.needsReview,
      source: "scan",
    }));
    applyMeasuredScores(db, scanId, snapshot);
    applyThumbnails(db, scanId, snapshot);
    const tech = listMetrics(db, scanId, { pageId: null, keyPrefix: "technology.detected" })[0];
    if (tech?.status === "measured") snapshot.technologies = tech.details?.technologies ?? [];
  } else {
    snapshot.issues = analyzeSnapshot(snapshot).map((issue) => ({ ...issue, source: "scan" }));
  }
  return snapshot;
}

function evidenceText(evidence) {
  if (!evidence) return null;
  const parts = [];
  if (evidence.value) parts.push(evidence.value);
  if (evidence.expected) parts.push(`expected ${evidence.expected}`);
  if (evidence.items?.length) parts.push(...evidence.items.slice(0, 8));
  if (evidence.html) parts.push(evidence.html);
  return parts.join("\n") || null;
}

/** Replace "not measured" with the audited accessibility and lab performance scores. */
function applyMeasuredScores(db, scanId, snapshot) {
  const metrics = listMetrics(db, scanId);
  const byPage = new Map(snapshot.pages.map((p) => [p.id, p]));
  for (const m of metrics) {
    const page = m.page_id ? byPage.get(m.page_id) : null;
    if (!page) continue;
    if (m.key === "accessibility.score") {
      page.metrics.accessibilityScore =
        m.status === "measured" ? measured(m.value, m.measured_at) : unavailable(m.reason ?? "Not audited.");
    }
    if (
      m.key === "performance.score" &&
      (m.device === "mobile" || page.metrics.performanceScore.status !== "measured")
    ) {
      page.metrics.performanceScore =
        m.status === "measured" ? measured(m.value, m.measured_at) : unavailable(m.reason ?? "Not measured.");
    }
  }
  const auditReason = (key) => metrics.find((m) => !m.page_id && m.key === `audit.${key}`)?.reason;
  const a11yReason = auditReason("accessibility") ?? "Not in the audited sample of pages.";
  const perfReason = auditReason("performance") ?? "Not in the measured sample of pages.";
  // Per-page analysis summary for the 3D panels: category scores, lab runs, axe totals.
  for (const m of metrics) {
    const page = m.page_id ? byPage.get(m.page_id) : null;
    if (!page) continue;
    page.analysis ??= { scores: {}, performance: {}, accessibility: null };
    const a = page.analysis;
    if (m.key.startsWith("score.") && m.key !== "score.accessibility" && m.key !== "score.performance")
      a.scores[m.key.slice(6)] = m.value;
    if (m.key === "mobile.layout") {
      a.layout =
        m.status === "measured"
          ? { viewports: m.details?.viewports ?? [], source: m.source }
          : { viewports: [], reason: m.reason };
    }
    if (m.key === "accessibility.score") {
      a.scores.accessibility = m.status === "measured" ? m.value : null;
      a.accessibility =
        m.status === "measured"
          ? { score: m.value, source: m.source, ...(m.details ?? {}) }
          : { score: null, reason: m.reason };
    }
    if (m.key === "performance.score" && m.device) {
      a.performance[m.device] =
        m.status === "measured" && m.details
          ? {
              score: m.value,
              metrics: m.details.metrics,
              requests: m.details.requests,
              totalBytes: m.details.totalBytes,
              source: m.source,
            }
          : { score: null, reason: m.reason };
      a.scores.performance = a.performance.mobile?.score ?? a.performance.desktop?.score ?? null;
    }
  }
  for (const page of snapshot.pages) {
    if (page.metrics.accessibilityScore.reason === NOT_YET)
      page.metrics.accessibilityScore = unavailable(a11yReason);
    if (page.metrics.performanceScore.reason === NOT_YET)
      page.metrics.performanceScore = unavailable(perfReason);
  }
}

/** Small structured evidence for UI: up to 5 elements (selector + HTML) or items. */
function compactEvidence(evidence) {
  if (!evidence) return null;
  return {
    value: evidence.value ?? null,
    expected: evidence.expected ?? null,
    items: evidence.items?.slice(0, 8) ?? null,
    nodes: evidence.nodes?.slice(0, 5).map((n) => ({ target: n.target, html: n.html.slice(0, 240) })) ?? null,
    level: evidence.level ?? null,
    viewport: evidence.viewport ?? null,
    screenshot: evidence.screenshot ?? null,
  };
}

/** Billboard picture per page (see thumbnail-service.js). Pages without one get none. */
function applyThumbnails(db, scanId, snapshot) {
  const byPage = thumbnailArtifacts(db, scanId);
  for (const page of snapshot.pages) if (byPage.has(page.id)) page.thumbnail = byPage.get(page.id);
}
