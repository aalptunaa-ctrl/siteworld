/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";

import { clearArtifacts, defaultArtifactRoot, saveArtifact } from "../artifacts/store.js";
import { captureThumbnails } from "./thumbnails.js";
import { clearAnalysis, insertFindings, insertMetric } from "../db/analysis-repository.js";
import { now } from "../db/index.js";
import { addEvent, getScan, refreshCounters, updateScan } from "../db/scan-repository.js";
import { ROBOTS_TOKEN } from "../env.js";
import { safeFetch } from "../security/safe-fetch.js";
import { publicInternetGuard } from "../security/ssrf.js";
import { probeTls } from "../security/tls-probe.js";
import { buildScanSnapshot } from "../services/snapshot.js";

import { accessibilityScore, axeFindings } from "./accessibility.js";
import {
  auditAccessibility,
  captureViewports,
  measurePerformance,
  openAuditBrowser,
} from "./browser-audits.js";
import { contentPageFindings, simhashIndex } from "./content.js";
import { loadAnalysisContext } from "./context.js";
import { performanceFindings } from "./performance.js";
import {
  CATEGORIES,
  CATEGORY_WEIGHTS,
  deductionScore,
  healthIndex,
  SCORE_VERSION,
  siteScore,
} from "./scoring.js";
import { securityPageFindings, securitySiteFindings } from "./security.js";
import { seoPageFindings } from "./seo.js";
import { technicalPageFindings, technicalSiteFindings } from "./technical.js";
import { detectTechnologies } from "./technology.js";
import { layoutFindings, mobilePageFindings, uxPageFindings, uxSiteFindings } from "./ux.js";

export const DEFAULT_SAMPLES = { auditPages: 12, perfPages: 4, layoutPages: 4, thumbnailPages: 120 };

/**
 * Analyze a crawled scan: deterministic rules on every page (technical, SEO,
 * security headers, content, UX), technology detection, passive TLS and
 * http→https probes, axe-core on a sample, layout at six viewports with
 * screenshots and lab performance on smaller samples, then scores.
 * Idempotent: re-running replaces previous findings, metrics and screenshots.
 *
 * @param {{ guard?: object, userAgent?: string, browserChannel?: string, browser?: null,
 *   probes?: false, artifactRoot?: string }} [deps]
 *   `browser: null` skips browser audits (tests, or no Chrome); `probes: false` skips network probes.
 */
export async function runAnalysis(db, scanId, deps = {}) {
  const emit = (type, payload) => addEvent(db, scanId, type, payload);
  const scan = getScan(db, scanId);
  if (!scan || scan.status === "cancelled") return scan;
  updateScan(db, scanId, { status: "running", stage: "analyzing", error: null });
  emit("scan.stage", { stage: "analyzing" });
  clearAnalysis(db, scanId);
  // Content models cite finding ids and section screenshots; both are replaced below.
  db.prepare("DELETE FROM page_contents WHERE scan_id = ?").run(scanId);
  db.prepare("DELETE FROM page_thumbnails WHERE scan_id = ?").run(scanId);
  const artifactRoot = deps.artifactRoot ?? defaultArtifactRoot();
  clearArtifacts(db, artifactRoot, scanId);

  const ctx = loadAnalysisContext(db, scanId);
  const urlById = new Map(ctx.pages.map((p) => [p.id, p.final_url]));
  const urlOf = (pageId) => urlById.get(pageId) ?? null;

  // ── Rules on every page ────────────────────────────────────────────────
  ctx.simhashes = simhashIndex(ctx.analyzable);
  const findings = [];
  for (const page of ctx.pages) {
    findings.push(...technicalPageFindings(page, ctx));
    if (ctx.analyzable.includes(page)) {
      findings.push(...seoPageFindings(page, ctx));
      findings.push(...performanceFindings(page.id, page.final_url, {}, page.meta?.tech));
      findings.push(...securityPageFindings(page));
      findings.push(...contentPageFindings(page, ctx));
      findings.push(...uxPageFindings(page));
      findings.push(...mobilePageFindings(page));
    }
  }
  const probes = deps.probes === false ? null : await runProbes(ctx.rootUrl, deps);
  const siteFindings = [
    ...technicalSiteFindings(ctx),
    ...uxSiteFindings(ctx),
    ...(probes ? securitySiteFindings(probes) : []),
  ];
  insertFindings(db, scanId, [...findings, ...siteFindings], urlOf);
  emit("analysis.rules", { findings: findings.length + siteFindings.length, pages: ctx.pages.length });
  if (probes?.tls)
    insertMetric(db, scanId, {
      key: "security.tls",
      value: probes.tls.daysLeft,
      unit: "days",
      source: "TLS handshake",
      details: probes.tls,
    });

  // ── Technologies ───────────────────────────────────────────────────────
  const technologies = detectTechnologies(ctx.analyzable);
  insertMetric(db, scanId, {
    key: "technology.detected",
    value: technologies.length,
    unit: "count",
    status: ctx.analyzable.some((p) => p.meta?.tech?.signals) ? "measured" : "unavailable",
    source: "Signatures: headers, cookies, generator, script URLs, HTML markers",
    reason: ctx.analyzable.some((p) => p.meta?.tech?.signals)
      ? null
      : "Pages were crawled by an older version without technology signals. Scan again.",
    details: { technologies },
  });
  // ── Samples for browser audits ─────────────────────────────────────────
  const importance = pageImportance(db, scanId);
  const samples = { ...DEFAULT_SAMPLES, ...scan.limits };
  const auditSample = pickSample(ctx, importance, samples.auditPages);
  const perfSample = pickSample(ctx, importance, samples.perfPages);
  const layoutSample = pickSample(ctx, importance, samples.layoutPages);
  // Billboards: the most important pages (layout-sampled pages reuse their laptop screenshot).
  const thumbSample = ctx.analyzable
    .slice()
    .sort((a, b) => (importance.get(b.id) ?? 0) - (importance.get(a.id) ?? 0))
    .filter((p) => !layoutSample.includes(p))
    .slice(0, Math.max(0, samples.thumbnailPages - layoutSample.length));
  const layoutMeasured = new Set();
  const browserFindings = [];

  const a11yScores = [];
  const perfScores = [];
  const session =
    deps.browser === null
      ? { browser: null, reason: "Browser audits were skipped for this run." }
      : await openAuditBrowser({
          channel: deps.browserChannel,
          userAgent: deps.userAgent ?? `${ROBOTS_TOKEN}/0.2`,
          guard: deps.guard ?? publicInternetGuard,
        });

  try {
    if (!session.browser) {
      for (const key of ["accessibility", "performance", "mobile"]) {
        insertMetric(db, scanId, {
          key: `audit.${key}`,
          status: "unavailable",
          source: "browser",
          reason: session.reason,
        });
      }
      emit("analysis.audits-unavailable", { reason: session.reason });
    } else {
      for (const [i, page] of auditSample.entries()) {
        if (getScan(db, scanId).cancelRequested) return finish("cancelled");
        emit("analysis.audit", {
          kind: "accessibility",
          url: page.final_url,
          index: i + 1,
          of: auditSample.length,
        });
        try {
          const result = await auditAccessibility(session, page.final_url);
          const score = accessibilityScore(result);
          insertFindings(db, scanId, axeFindings(page.id, page.final_url, result), urlOf);
          insertMetric(db, scanId, {
            pageId: page.id,
            key: "accessibility.score",
            value: score,
            unit: "score",
            source: `axe-core ${result.engine}`,
            details: {
              violations: result.violations.length,
              incomplete: result.incomplete.length,
              passes: result.passes,
            },
          });
          a11yScores.push({ pageId: page.id, score, weight: weightOf(importance, page.id) });
        } catch (error) {
          insertMetric(db, scanId, {
            pageId: page.id,
            key: "accessibility.score",
            status: "unavailable",
            source: "axe-core",
            reason: `Audit failed: ${String(error.message).split("\n")[0]}`,
          });
        }
      }
      for (const [i, page] of layoutSample.entries()) {
        if (getScan(db, scanId).cancelRequested) return finish("cancelled");
        emit("analysis.audit", {
          kind: "layout (6 viewports)",
          url: page.final_url,
          index: i + 1,
          of: layoutSample.length,
        });
        try {
          const captures = await captureViewports(session, page.final_url);
          const shotIds = new Map();
          for (const c of captures) {
            if (!c.screenshot) continue;
            shotIds.set(
              c.viewport.id,
              saveArtifact(db, artifactRoot, scanId, {
                pageId: page.id,
                kind: "screenshot",
                viewport: c.viewport.id,
                width: c.viewport.width,
                height: c.viewport.height,
                mime: "image/jpeg",
                buffer: c.screenshot,
              }),
            );
          }
          const measuredCount = captures.filter((c) => c.layout).length;
          if (measuredCount === 0)
            throw new Error(captures.find((c) => c.error)?.error ?? "No viewport loaded.");
          const found = layoutFindings(page.id, page.final_url, captures, shotIds);
          insertFindings(db, scanId, found, urlOf);
          browserFindings.push(...found);
          layoutMeasured.add(page.id);
          insertMetric(db, scanId, {
            pageId: page.id,
            key: "mobile.layout",
            value: measuredCount,
            unit: "viewports",
            source: "SiteWorld layout check (Chrome)",
            details: {
              viewports: captures.map((c) => ({
                id: c.viewport.id,
                label: c.viewport.label,
                width: c.viewport.width,
                height: c.viewport.height,
                screenshot: shotIds.get(c.viewport.id) ?? null,
                error: c.error ?? null,
                overflow: c.layout?.overflow ?? null,
                scrollWidth: c.layout?.scrollWidth ?? null,
                smallTextShare: c.layout?.text.total
                  ? Math.round((c.layout.text.small / c.layout.text.total) * 100) / 100
                  : null,
              })),
            },
          });
        } catch (error) {
          insertMetric(db, scanId, {
            pageId: page.id,
            key: "mobile.layout",
            status: "unavailable",
            source: "SiteWorld layout check (Chrome)",
            reason: `Layout check failed: ${String(error.message).split("\n")[0]}`,
          });
        }
      }
      // Pages that fail get no billboard; nothing is shown in their place.
      await captureThumbnails(db, artifactRoot, scanId, session, thumbSample, {
        stop: () => getScan(db, scanId).cancelRequested,
        onStart: (page, i) => {
          if (i % 10 === 0)
            emit("analysis.audit", {
              kind: "thumbnails",
              url: page.final_url,
              index: i + 1,
              of: thumbSample.length,
            });
        },
      });
      if (getScan(db, scanId).cancelRequested) return finish("cancelled");
      for (const [i, page] of perfSample.entries()) {
        if (getScan(db, scanId).cancelRequested) return finish("cancelled");
        const runs = {};
        for (const device of ["desktop", "mobile"]) {
          emit("analysis.audit", {
            kind: `performance (${device})`,
            url: page.final_url,
            index: i + 1,
            of: perfSample.length,
          });
          try {
            const run = await measurePerformance(session, page.final_url, device);
            runs[device] = run;
            insertMetric(db, scanId, {
              pageId: page.id,
              key: "performance.score",
              device,
              value: run.score,
              unit: "score",
              status: run.score === null ? "unavailable" : "measured",
              source: "SiteWorld lab (Chrome)",
              reason: run.score === null ? "No paint metrics were recorded." : null,
              details: run,
            });
            for (const [k, v] of Object.entries(run.metrics)) {
              insertMetric(db, scanId, {
                pageId: page.id,
                key: `performance.${k}`,
                device,
                value: v,
                unit: k === "cls" ? "" : "ms",
                status: v === null ? "unavailable" : "measured",
                source: "SiteWorld lab (Chrome)",
              });
            }
          } catch (error) {
            insertMetric(db, scanId, {
              pageId: page.id,
              key: "performance.score",
              device,
              status: "unavailable",
              source: "SiteWorld lab (Chrome)",
              reason: `Measurement failed: ${String(error.message).split("\n")[0]}`,
            });
          }
        }
        insertFindings(db, scanId, performanceFindings(page.id, page.final_url, runs, null), urlOf);
        const best = runs.mobile?.score ?? runs.desktop?.score;
        if (best !== null && best !== undefined)
          perfScores.push({ pageId: page.id, score: best, weight: weightOf(importance, page.id) });
      }
    }
  } finally {
    await session.browser?.close().catch(() => {});
  }

  // ── Scores ─────────────────────────────────────────────────────────────
  const byPage = new Map();
  for (const f of [...findings, ...browserFindings]) {
    if (!f.pageId) continue;
    if (!byPage.has(f.pageId)) byPage.set(f.pageId, []);
    byPage.get(f.pageId).push(f);
  }
  // Which pages each rule-based category is scored on.
  const scoredPages = {
    technical: ctx.pages,
    seo: ctx.analyzable,
    security: ctx.analyzable,
    content: ctx.analyzable.filter((p) => p.meta?.tech?.content),
    ux: ctx.analyzable.filter((p) => p.meta?.tech?.ux),
    mobile: ctx.analyzable.filter((p) => layoutMeasured.has(p.id)),
  };
  const pageScores = {};
  for (const [category, pages] of Object.entries(scoredPages)) {
    pageScores[category] = [];
    for (const page of pages) {
      const own = (byPage.get(page.id) ?? []).filter((f) => f.category === category);
      const score = deductionScore(own);
      pageScores[category].push({ pageId: page.id, score, weight: weightOf(importance, page.id) });
      insertMetric(db, scanId, {
        pageId: page.id,
        key: `score.${category}`,
        value: score,
        unit: "score",
        source: `SiteWorld scoring v${SCORE_VERSION}`,
      });
    }
  }
  const categories = {
    ...Object.fromEntries(
      Object.keys(scoredPages).map((category) => [
        category,
        siteScore({
          pageScores: pageScores[category],
          siteFindings: siteFindings.filter((f) => f.category === category),
          totalPages: category === "technical" ? ctx.pages.length : ctx.analyzable.length,
        }),
      ]),
    ),
    performance: siteScore({ pageScores: perfScores, totalPages: ctx.analyzable.length }),
    accessibility: siteScore({ pageScores: a11yScores, totalPages: ctx.analyzable.length }),
  };
  const OLD_CRAWL = "Pages were crawled by an older version without these facts. Scan the site again.";
  const unavailableReason = {
    performance: session.reason,
    accessibility: session.reason,
    mobile: session.reason,
    content: OLD_CRAWL,
    ux: OLD_CRAWL,
  };
  for (const key of CATEGORIES) {
    const c = categories[key];
    insertMetric(db, scanId, {
      key: `score.${key}`,
      value: c.score,
      unit: "score",
      status: c.score === null ? "unavailable" : "measured",
      source: `SiteWorld scoring v${SCORE_VERSION}`,
      reason: c.score === null ? (unavailableReason[key] ?? "No pages could be measured.") : null,
      details: { coverage: c.coverage, siteDeduction: c.siteDeduction ?? 0, weight: CATEGORY_WEIGHTS[key] },
    });
  }
  const health = healthIndex(categories);
  insertMetric(db, scanId, {
    key: "score.health",
    value: health.score,
    unit: "score",
    status: health.score === null ? "unavailable" : "measured",
    source: `SiteWorld scoring v${SCORE_VERSION}`,
    details: { missing: health.missing, weights: CATEGORY_WEIGHTS },
  });
  return finish("completed", {
    health: health.score,
    ...Object.fromEntries(CATEGORIES.map((k) => [k, categories[k].score])),
  });

  function finish(status, scores = null) {
    refreshCounters(db, scanId);
    updateScan(db, scanId, { status, stage: status, completedAt: now(), currentUrl: null });
    const final = getScan(db, scanId);
    emit(status === "completed" ? "scan.completed" : "scan.cancelled", { ...final.progress, scores });
    return final;
  }
}

/** Passive site probes for HTTPS sites: the TLS certificate and whether http:// redirects. */
async function runProbes(rootUrl, deps) {
  const root = new URL(rootUrl);
  if (root.protocol !== "https:") return null;
  const guard = deps.guard ?? publicInternetGuard;
  const out = { rootUrl, tls: null, httpRedirect: null };
  try {
    out.tls = await probeTls(root.hostname, { guard });
  } catch {
    // No certificate data; the crawl itself already succeeded over HTTPS.
  }
  const httpUrl = `http://${root.host}/`;
  try {
    const res = await safeFetch(httpUrl, {
      guard,
      userAgent: deps.userAgent ?? `${ROBOTS_TOKEN}/0.2`,
      timeoutMs: 8000,
      maxBytes: 64 * 1024,
    });
    out.httpRedirect = {
      url: httpUrl,
      redirects: res.finalUrl.startsWith("https:"),
      finalUrl: res.finalUrl,
      status: res.status,
    };
  } catch {
    // Port 80 closed or refused: nothing is served unencrypted, which is fine.
  }
  return out;
}

function pageImportance(db, scanId) {
  const snapshot = buildScanSnapshot(db, scanId, { withIssues: false });
  if (!snapshot) return new Map();
  const graph = buildWebsiteGraph(snapshot);
  return new Map(graph.nodes.map((n) => [n.id, n.importance]));
}

const weightOf = (importance, pageId) => 0.25 + (importance.get(pageId) ?? 0);

/**
 * Pages for browser audits: the homepage, then the most important page of
 * each URL template (path shape with ids/numbers folded), then the rest by
 * importance. Templates matter because pages built from one template share
 * most of their issues.
 */
export function pickSample(ctx, importance, size) {
  const candidates = ctx.analyzable
    .slice()
    .sort((a, b) => (importance.get(b.id) ?? 0) - (importance.get(a.id) ?? 0));
  const template = (p) =>
    new URL(p.final_url).pathname
      .split("/")
      .filter(Boolean)
      .slice(0, 2)
      .map((seg, i, arr) => (i === arr.length - 1 && arr.length > 1 ? "*" : seg.replace(/\d+/g, "#")))
      .join("/");
  const picked = [];
  const seen = new Set();
  const root = candidates.find((p) => p.normalized_url === ctx.rootUrl);
  if (root) {
    picked.push(root);
    seen.add(template(root));
  }
  for (const p of candidates) {
    if (picked.length >= size) break;
    const t = template(p);
    if (!seen.has(t)) {
      seen.add(t);
      picked.push(p);
    }
  }
  for (const p of candidates) {
    if (picked.length >= size) break;
    if (!picked.includes(p)) picked.push(p);
  }
  return picked.slice(0, size);
}
