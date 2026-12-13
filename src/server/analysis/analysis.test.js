/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { existsSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";

import { DEFAULT_LIMITS, runCrawl } from "../crawler/crawl.js";
import { listFindings, listMetrics } from "../db/analysis-repository.js";
import { openDatabase } from "../db/index.js";
import { createScan, getScan, upsertProject } from "../db/scan-repository.js";
import { getAnalysisSummary } from "../services/analysis-service.js";
import { buildScanSnapshot } from "../services/snapshot.js";
import { startFixtureSite } from "../testing/fixture-site.js";

import { accessibilityScore, wcagCriteria, wcagLevel } from "./accessibility.js";
import {
  auditAccessibility,
  labScore,
  logNormalScore,
  measurePerformance,
  openAuditBrowser,
} from "./browser-audits.js";
import { runAnalysis } from "./run-analysis.js";
import { deductionScore, healthIndex, siteScore } from "./scoring.js";
import { headingSkips } from "./seo.js";

describe("scoring", () => {
  it("log-normal curve matches Lighthouse's control points", () => {
    expect(logNormalScore(2500, 2500, 4000)).toBeCloseTo(0.9, 2);
    expect(logNormalScore(4000, 2500, 4000)).toBeCloseTo(0.5, 2);
    expect(logNormalScore(20000, 2500, 4000)).toBeLessThan(0.05);
  });

  it("lab score ignores missing metrics instead of treating them as perfect", () => {
    expect(labScore({ fcp: null, lcp: null, tbt: null, cls: null }, "mobile")).toBeNull();
    expect(labScore({ fcp: 900, lcp: 1100, tbt: 0, cls: 0 }, "desktop")).toBeGreaterThan(95);
  });

  it("deducts once per rule by worst severity and skips manual-review items", () => {
    const f = (ruleId, severity, needsReview = false) => ({ ruleId, severity, needsReview });
    expect(
      deductionScore([f("a", "minor"), f("a", "serious"), f("b", "moderate"), f("c", "critical", true)]),
    ).toBe(100 - 12 - 6);
  });

  it("reports unavailable categories instead of a score, and the index lists them", () => {
    expect(siteScore({ pageScores: [], totalPages: 5 })).toEqual({
      score: null,
      coverage: { measured: 0, total: 5 },
    });
    expect(
      healthIndex({
        technical: { score: 80 },
        seo: { score: 60 },
        performance: { score: null },
        accessibility: { score: null },
      }),
    ).toEqual({
      score: 70, // (80·0.2 + 60·0.2) / 0.4 with v2 weights
      missing: ["performance", "accessibility"],
    });
  });

  it("maps axe tags to WCAG criteria and levels without inventing any", () => {
    expect(wcagCriteria(["wcag2aa", "wcag143", "wcag1411", "cat.color"])).toEqual(["1.4.3", "1.4.11"]);
    expect(wcagLevel(["wcag2aa", "wcag143"])).toBe("AA");
    expect(wcagCriteria(["best-practice"])).toEqual([]);
    expect(accessibilityScore({ violations: [{ impact: "critical" }, { impact: "minor" }] })).toBe(83);
  });

  it("finds skipped heading levels", () => {
    expect(
      headingSkips([
        { level: 1, text: "A" },
        { level: 2, text: "B" },
        { level: 4, text: "C" },
      ]),
    ).toEqual(["H2 → H4: “C”"]);
  });
});

describe("runAnalysis (fixture site, rules only)", () => {
  let site;
  let db;
  let scan;
  beforeAll(async () => {
    site = await startFixtureSite();
    db = openDatabase(":memory:");
    const project = upsertProject(db, { host: "127.0.0.1", rootUrl: `${site.origin}/` });
    scan = createScan(db, {
      projectId: project.id,
      requestedUrl: `${site.origin}/`,
      limits: { ...DEFAULT_LIMITS },
    });
    const afterCrawl = await runCrawl(db, scan.id, { guard: site.guard, renderer: null, delayMs: 0 });
    expect(afterCrawl).toMatchObject({ status: "running", stage: "analyzing" });
    expect(db.prepare("SELECT type, status FROM jobs").all()).toEqual([
      { type: "scan.analyze", status: "queued" },
    ]);
    await runAnalysis(db, scan.id, { browser: null });
  }, 30000);
  afterAll(() => site.close());

  const rules = () => new Set(listFindings(db, scan.id).map((f) => f.ruleId));

  it("completes the scan", () => {
    expect(getScan(db, scan.id)).toMatchObject({ status: "completed", stage: "completed" });
  });

  it("reports the fixture's real problems with evidence", () => {
    for (const rule of [
      "http-client-error",
      "broken-internal-link",
      "link-to-redirect",
      "orphan-page",
      "needs-javascript",
      "missing-viewport",
      "canonical-missing",
      "open-graph-missing",
      "image-alt-missing",
      "not-in-sitemap",
      "title-length",
    ]) {
      expect(rules().has(rule), rule).toBe(true);
    }
    const broken = listFindings(db, scan.id).find((f) => f.ruleId === "broken-internal-link");
    expect(broken.evidence.items.some((u) => u.endsWith("/missing"))).toBe(true);
    expect(broken.pageUrl).toBe(`${site.origin}/`);
  });

  it("doesn't report problems the site doesn't have", () => {
    expect(rules().has("robots-txt-missing")).toBe(false);
    // Only /app (a bare SPA shell) lacks <html lang>; every other fixture page sets it.
    expect(
      listFindings(db, scan.id)
        .filter((f) => f.ruleId === "lang-missing")
        .map((f) => new URL(f.pageUrl).pathname),
    ).toEqual(["/app"]);
    expect(rules().has("mixed-content")).toBe(false);
  });

  it("scores technical and SEO, and marks browser-only categories unavailable with a reason", () => {
    const summary = getAnalysisSummary(scan.id, { db });
    expect(summary.analyzed).toBe(true);
    expect(summary.categories.technical.score).toBeGreaterThan(0);
    expect(summary.categories.technical.score).toBeLessThan(100);
    expect(summary.categories.seo.score).toBeLessThan(100);
    expect(summary.categories.accessibility).toMatchObject({ score: null, status: "unavailable" });
    expect(summary.health.missing).toEqual(["performance", "accessibility", "mobile"]);
    expect(summary.audits.accessibility.available).toBe(false);
  });

  it("feeds stored findings into the 3D world snapshot", () => {
    const snapshot = buildScanSnapshot(db, scan.id);
    const graph = buildWebsiteGraph(snapshot);
    const home = graph.nodes.find((n) => n.normalizedUrl === `${site.origin}/`);
    expect(home.issues.some((i) => i.ruleId === "broken-internal-link")).toBe(true);
    expect(home.metrics.accessibilityScore).toMatchObject({
      status: "unavailable",
      reason: expect.stringContaining("skipped"),
    });
  });

  it("is idempotent", async () => {
    const before = listFindings(db, scan.id).length;
    await runAnalysis(db, scan.id, { browser: null });
    expect(listFindings(db, scan.id)).toHaveLength(before);
    expect(listMetrics(db, scan.id, { pageId: null }).filter((m) => m.key === "score.health")).toHaveLength(
      1,
    );
  });
});

const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
describe.skipIf(!existsSync(chrome))("browser audits (real Chrome)", () => {
  let site;
  let session;
  beforeAll(async () => {
    site = await startFixtureSite();
    session = await openAuditBrowser({
      channel: "chrome",
      userAgent: "SiteWorldBot/test",
      guard: site.guard,
    });
  }, 30000);
  afterAll(async () => {
    await session.browser?.close();
    await site.close();
  });

  it("runs axe-core and finds the image without alt (WCAG 1.1.1)", async () => {
    const result = await auditAccessibility(session, `${site.origin}/`);
    const imageAlt = result.violations.find((v) => v.id === "image-alt");
    expect(imageAlt).toBeDefined();
    expect(wcagCriteria(imageAlt.tags)).toContain("1.1.1");
    expect(imageAlt.nodes[0].html).toContain("<img");
  }, 60000);

  it("still finds axe on pages with an AMD loader (RequireJS)", async () => {
    const result = await auditAccessibility(session, `${site.origin}/amd`);
    expect(result.violations.some((v) => v.id === "image-alt")).toBe(true);
  }, 60000);

  it("measures lab performance on desktop and throttled mobile", async () => {
    const desktop = await measurePerformance(session, `${site.origin}/`, "desktop");
    expect(desktop.metrics.fcp).toBeGreaterThan(0);
    expect(desktop.metrics.ttfb).not.toBeNull();
    expect(desktop.score).toBeGreaterThanOrEqual(0);
    const mobile = await measurePerformance(session, `${site.origin}/`, "mobile");
    expect(mobile.metrics.fcp).toBeGreaterThan(desktop.metrics.fcp);
  }, 90000);
});
