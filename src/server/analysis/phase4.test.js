/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { listArtifacts, readArtifact } from "../artifacts/store.js";
import { DEFAULT_LIMITS, parseSetCookies, runCrawl } from "../crawler/crawl.js";
import {
  englishSyllables,
  readability,
  simhash,
  simhashDistance,
  textStats,
  turkishSyllables,
} from "../crawler/text-stats.js";
import { listFindings, listMetrics } from "../db/analysis-repository.js";
import { openDatabase } from "../db/index.js";
import { createScan, upsertProject } from "../db/scan-repository.js";
import { getAnalysisSummary } from "../services/analysis-service.js";
import { getThumbnails, requestThumbnails, runThumbnailJob } from "../services/thumbnail-service.js";
import { buildScanSnapshot } from "../services/snapshot.js";
import { startFixtureSite } from "../testing/fixture-site.js";

import { captureViewports, openAuditBrowser, VIEWPORTS } from "./browser-audits.js";
import { runAnalysis } from "./run-analysis.js";
import { securityPageFindings, securitySiteFindings } from "./security.js";
import { compareVersions } from "./tech-signatures.js";
import { detectTechnologies, vulnerableLibraries } from "./technology.js";
import { layoutFindings } from "./ux.js";

describe("text statistics", () => {
  it("counts syllables: exact for Turkish, heuristic for English", () => {
    expect(turkishSyllables("okunabilirlik")).toBe(6);
    expect(turkishSyllables("İstanbul")).toBe(3);
    expect(englishSyllables("readability")).toBe(5);
    expect(englishSyllables("the")).toBe(1);
  });

  it("computes Flesch and Ateşman only with enough text, and nothing for other languages", () => {
    // 120 words, 6 sentences, 180 syllables → 206.835 − 1.015·20 − 84.6·1.5 = 59.6
    expect(readability("en", 120, 6, 180)).toEqual({ formula: "flesch", score: 59.6, approximate: true });
    // Ateşman: 198.825 − 40.175·2.5 − 2.61·10 = 72.3
    expect(readability("tr", 200, 20, 500).score).toBeCloseTo(72.3, 1);
    expect(readability("en", 50, 5, 70)).toBeNull();
    expect(textStats(["Ceci est une phrase. ".repeat(40)], "fr").readability).toBeNull();
  });

  it("near-duplicate texts have close SimHashes, different texts don't", () => {
    const words = (s) => s.toLowerCase().split(/\s+/);
    const base =
      "the quick brown fox jumps over the lazy dog while the cat sleeps in the warm sun all afternoon long ".repeat(
        4,
      );
    const a = simhash(words(base));
    const b = simhash(words(base.replace("afternoon", "evening")));
    const c = simhash(
      words("completely unrelated content about databases indexes queries and storage engines ".repeat(6)),
    );
    expect(simhashDistance(a, b)).toBeLessThanOrEqual(8);
    expect(simhashDistance(a, c)).toBeGreaterThan(15);
  });
});

describe("security rules", () => {
  const page = (headers, url = "https://site.example/", ux = {}) => ({
    id: "p1",
    final_url: url,
    meta: { headers, tech: { ux, signals: { scripts: [], styles: [], markers: [] } } },
  });
  const ids = (findings) => findings.map((f) => f.ruleId).sort();

  it("reports missing headers on an HTTPS page", () => {
    expect(ids(securityPageFindings(page({})))).toEqual([
      "clickjacking-unprotected",
      "csp-missing",
      "hsts-missing",
      "nosniff-missing",
      "referrer-policy-missing",
    ]);
  });

  it("accepts a well-configured page and reads CSP details", () => {
    const good = {
      "strict-transport-security": "max-age=31536000; includeSubDomains",
      "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      cookies: [{ name: "sid", secure: true, httpOnly: true, sameSite: "lax" }],
    };
    expect(securityPageFindings(page(good))).toEqual([]);
    const unsafe = {
      ...good,
      "content-security-policy": "script-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
    };
    expect(ids(securityPageFindings(page(unsafe)))).toEqual(["csp-unsafe"]);
    // A nonce makes 'unsafe-inline' ignored by browsers, so it's fine.
    const nonce = {
      ...good,
      "content-security-policy": "script-src 'nonce-abc' 'unsafe-inline'; frame-ancestors 'none'",
    };
    expect(securityPageFindings(page(nonce))).toEqual([]);
  });

  it("flags plain HTTP, passwords over HTTP, version disclosure and cookie flags", () => {
    const found = securityPageFindings(
      page(
        {
          server: "nginx/1.18.0",
          cookies: [{ name: "sid", secure: false, httpOnly: false, sameSite: null }],
        },
        "http://site.example/",
        {
          passwordOnHttp: true,
        },
      ),
    );
    expect(ids(found)).toEqual(
      expect.arrayContaining(["https-missing", "password-over-http", "version-disclosure", "cookie-flags"]),
    );
    expect(found.find((f) => f.ruleId === "cookie-flags").evidence.items).toEqual([
      "sid: missing HttpOnly, SameSite",
    ]);
  });

  it("parses Set-Cookie attributes without keeping values", () => {
    expect(
      parseSetCookies(
        "sid=SECRET; Path=/; Secure; HttpOnly; SameSite=Strict\npref=1; Expires=Wed, 21 Oct 2026 07:28:00 GMT",
      ),
    ).toEqual([
      { name: "sid", secure: true, httpOnly: true, sameSite: "strict" },
      { name: "pref", secure: false, httpOnly: false, sameSite: null },
    ]);
  });

  it("reports an expiring certificate and a missing http→https redirect", () => {
    const found = securitySiteFindings({
      rootUrl: "https://site.example/",
      tls: { daysLeft: 5, validTo: "Nov 18 00:00:00 2026 GMT" },
      httpRedirect: {
        url: "http://site.example/",
        redirects: false,
        finalUrl: "http://site.example/",
        status: 200,
      },
    });
    expect(found.map((f) => [f.ruleId, f.severity])).toEqual([
      ["tls-expiring", "critical"],
      ["http-no-redirect", "serious"],
    ]);
    expect(
      securitySiteFindings({
        rootUrl: "https://x/",
        tls: { daysLeft: 200 },
        httpRedirect: { redirects: true },
      }),
    ).toEqual([]);
  });
});

describe("technology detection", () => {
  const page = (signals, headers = {}) => ({
    id: "p",
    meta: {
      headers,
      tech: { signals: { scripts: [], styles: [], markers: [], generator: null, ...signals } },
    },
  });

  it("names the signals behind each detection, with versions from URLs", () => {
    const tech = detectTechnologies([
      page(
        {
          generator: "WordPress 6.4.2",
          scripts: [
            "https://site.example/wp-includes/js/jquery/jquery.min.js?ver=3.7.1",
            "https://cdn.example/jquery-1.11.1.min.js",
          ],
          markers: ["wordpress", "gtm"],
        },
        { server: "nginx/1.25.3", "x-powered-by": "PHP/8.2.1" },
      ),
    ]);
    const by = Object.fromEntries(tech.map((t) => [t.name, t]));
    expect(by.WordPress).toMatchObject({ category: "cms", version: "6.4.2", confidence: 0.95 });
    expect(by.WordPress.evidence).toContain("generator: WordPress 6.4.2");
    expect(by.Nginx.version).toBe("1.25.3");
    expect(by.PHP.version).toBe("8.2.1");
    expect(by["Google Tag Manager"].evidence).toEqual(["html marker gtm"]);
    expect(by.jQuery).toBeDefined();
  });

  it("reports only documented vulnerable versions", () => {
    expect(compareVersions("1.11.1", "3.5.0")).toBe(-1);
    expect(compareVersions("3.5.0", "3.5")).toBe(0);
    const old = detectTechnologies([page({ scripts: ["https://x.example/js/jquery-1.11.1.min.js"] })]);
    expect(vulnerableLibraries(old)).toMatchObject([{ name: "jQuery", version: "1.11.1" }]);
    const current = detectTechnologies([page({ scripts: ["https://x.example/js/jquery-3.7.1.min.js"] })]);
    expect(vulnerableLibraries(current)).toEqual([]);
    // Without a version nothing is claimed (except end-of-life products).
    const unknown = detectTechnologies([page({ scripts: ["https://x.example/js/jquery.min.js"] })]);
    expect(vulnerableLibraries(unknown)).toEqual([]);
  });
});

describe("layout findings", () => {
  const vp = (id) => VIEWPORTS.find((v) => v.id === id);
  const layout = (over = {}) => ({
    vw: 390,
    vh: 844,
    scrollWidth: 390,
    overflow: false,
    offenders: [],
    text: { total: 1000, small: 0, samples: [] },
    fixed: [],
    ...over,
  });

  it("cites viewport and screenshot for overflow, small text and overlays", () => {
    const captures = [
      {
        viewport: vp("phone"),
        layout: layout({
          overflow: true,
          scrollWidth: 910,
          offenders: [{ selector: "div.wide", right: 910, width: 900 }],
          text: { total: 1000, small: 400, samples: [] },
          fixed: [
            { selector: "div#promo", position: "fixed", top: 253, height: 591, width: 390, coverage: 0.7 },
          ],
        }),
      },
      { viewport: vp("desktop"), layout: layout({ vw: 1920, vh: 1080 }) },
    ];
    const found = layoutFindings("p", "https://x/", captures, new Map([["phone", "art_123456"]]));
    expect(found.map((f) => f.ruleId).sort()).toEqual(["horizontal-scroll", "overlay-on-load", "small-text"]);
    const overflow = found.find((f) => f.ruleId === "horizontal-scroll");
    expect(overflow).toMatchObject({ severity: "serious", category: "mobile" });
    expect(overflow.evidence).toMatchObject({ viewport: "phone", screenshot: "art_123456" });
    expect(overflow.evidence.nodes[0].target).toBe("div.wide");
  });

  it("treats a top bar as a header, not an overlay", () => {
    const captures = [
      {
        viewport: vp("phone"),
        layout: layout({
          fixed: [
            { selector: "header", position: "sticky", top: 0, height: 260, width: 390, coverage: 0.31 },
          ],
        }),
      },
    ];
    expect(layoutFindings("p", "https://x/", captures).map((f) => f.ruleId)).toEqual(["sticky-header-tall"]);
  });
});

describe("runAnalysis — Phase 4 rules (fixture site, no browser)", () => {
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
    await runCrawl(db, scan.id, { guard: site.guard, renderer: null, delayMs: 0, analyze: false });
    await runAnalysis(db, scan.id, { browser: null, guard: site.guard });
  }, 30000);
  afterAll(() => site.close());

  const on = (rule, pathname) =>
    listFindings(db, scan.id).filter(
      (f) => f.ruleId === rule && (!pathname || new URL(f.pageUrl).pathname === pathname),
    );

  it("finds the guide page's content, security and library problems with evidence", () => {
    expect(on("readability-low", "/guide")[0].evidence.value).toMatch(/^Flesch Reading Ease -?\d/);
    expect(on("long-sentences", "/guide")).toHaveLength(1);
    expect(on("content-stale", "/guide")[0].evidence.value).toBe("published 2015-03-01");
    expect(on("vulnerable-library", "/guide")[0]).toMatchObject({
      title: "jQuery 1.11.1: known vulnerabilities",
      category: "security",
    });
    expect(on("version-disclosure", "/guide")[0].evidence.items).toEqual(["Server: Apache/2.4.1"]);
    expect(on("cookie-flags", "/guide")[0].evidence.items).toEqual(["sid: missing HttpOnly, SameSite"]);
  });

  it("doesn't report headers the page sends", () => {
    expect(on("csp-missing", "/secure")).toHaveLength(0);
    expect(on("clickjacking-unprotected", "/secure")).toHaveLength(0);
    expect(on("cookie-flags", "/secure")).toHaveLength(0);
    expect(on("csp-missing", "/about")).toHaveLength(1);
    // The fixture is served over plain HTTP — correctly reported on every page.
    expect(on("https-missing", "/")).toHaveLength(1);
  });

  it("scores the new categories, keeps mobile unavailable without a browser", () => {
    const summary = getAnalysisSummary(scan.id, { db });
    expect(summary.categories.security.score).toBeLessThan(100);
    expect(summary.categories.content.score).not.toBeNull();
    expect(summary.categories.ux.score).not.toBeNull();
    expect(summary.categories.mobile).toMatchObject({ score: null, status: "unavailable" });
    expect(summary.health.missing).toEqual(["performance", "accessibility", "mobile"]);
    expect(summary.technologies.items.find((t) => t.name === "jQuery")).toMatchObject({ version: "1.11.1" });
  });

  it("puts every category score on the page in the 3D snapshot", () => {
    const guide = buildScanSnapshot(db, scan.id).pages.find((p) => p.url.endsWith("/guide"));
    expect(Object.keys(guide.analysis.scores).sort()).toEqual(
      expect.arrayContaining(["content", "security", "seo", "technical", "ux"]),
    );
    expect(guide.analysis.scores.security).toBeLessThan(100);
  });
});

const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
describe.skipIf(!existsSync(chrome))("six viewports and screenshots (real Chrome)", () => {
  let site;
  let db;
  let scan;
  let root;
  beforeAll(async () => {
    site = await startFixtureSite();
    root = mkdtempSync(path.join(tmpdir(), "siteworld-artifacts-"));
    db = openDatabase(":memory:");
    const project = upsertProject(db, { host: "127.0.0.1", rootUrl: `${site.origin}/` });
    scan = createScan(db, {
      projectId: project.id,
      requestedUrl: `${site.origin}/`,
      limits: { ...DEFAULT_LIMITS, auditPages: 0, perfPages: 0, layoutPages: 3, thumbnailPages: 5 },
    });
    await runCrawl(db, scan.id, { guard: site.guard, renderer: null, delayMs: 0, analyze: false });
  }, 30000);
  afterAll(async () => {
    await site.close();
    rmSync(root, { recursive: true, force: true });
  });

  it("measures the broken phone layout of the guide page", async () => {
    const session = await openAuditBrowser({
      channel: "chrome",
      userAgent: "SiteWorldBot/test",
      guard: site.guard,
    });
    try {
      const captures = await captureViewports(session, `${site.origin}/guide`);
      expect(captures.map((c) => c.viewport.id)).toEqual(VIEWPORTS.map((v) => v.id));
      const phone = captures.find((c) => c.viewport.id === "phone");
      expect(phone.layout.overflow).toBe(true);
      expect(phone.layout.offenders.some((o) => o.width === 900)).toBe(true);
      expect(phone.layout.text.small).toBeGreaterThan(0);
      expect(phone.layout.fixed.some((f) => f.selector.includes("promo"))).toBe(true);
      const desktop = captures.find((c) => c.viewport.id === "desktop");
      expect(desktop.layout.overflow).toBe(false);
      expect(phone.screenshot.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8])); // JPEG
    } finally {
      await session.browser.close();
    }
  }, 90000);

  it("stores screenshots and scores mobile on the measured pages", async () => {
    await runAnalysis(db, scan.id, { guard: site.guard, artifactRoot: root, browserChannel: "chrome" });
    const shots = listArtifacts(db, scan.id);
    expect(shots.length).toBeGreaterThanOrEqual(12); // 3 pages × 6 viewports, minus any failed loads
    const file = readArtifact(db, root, scan.id, shots[0].id);
    expect(file.body.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
    const layout = listMetrics(db, scan.id, { keyPrefix: "mobile.layout" });
    expect(layout).toHaveLength(3);
    // Billboards: 2 thumbnails (640×400 JPEG) for the next pages, plus the 3 laptop shots reused.
    const thumbs = listArtifacts(db, scan.id).filter((a) => a.kind === "thumbnail");
    expect(thumbs).toHaveLength(2);
    expect(thumbs[0]).toMatchObject({ width: 640, height: 400, mime: "image/jpeg" });
    const jpeg = readArtifact(db, root, scan.id, thumbs[0].id).body;
    // JPEG SOF0 holds the real pixel size: check it is half-resolution, not 1280×800.
    const sof = jpeg.indexOf(Buffer.from([0xff, 0xc0]));
    expect([jpeg.readUInt16BE(sof + 7), jpeg.readUInt16BE(sof + 5)]).toEqual([640, 400]);
    expect(buildScanSnapshot(db, scan.id).pages.filter((p) => p.thumbnail)).toHaveLength(5);
    const summary = getAnalysisSummary(scan.id, { db });
    expect(summary.categories.mobile.coverage).toEqual({ measured: 3, total: expect.any(Number) });
    // Re-running replaces screenshots instead of piling them up.
    await runAnalysis(db, scan.id, { guard: site.guard, artifactRoot: root, browserChannel: "chrome" });
    expect(listArtifacts(db, scan.id)).toHaveLength(shots.length);
    expect(readArtifact(db, root, scan.id, shots[0].id)).toBeNull();
  }, 180000);

  it("captures billboard snapshots on demand for pages analysis skipped", async () => {
    const before = getThumbnails(scan.id, { db });
    const pages = db.prepare("SELECT id, is_html, status_code FROM pages WHERE scan_id = ?").all(scan.id);
    const missing = pages
      .filter((p) => p.is_html && p.status_code < 400 && !before.ready[p.id])
      .map((p) => p.id);
    const broken = pages.filter((p) => !p.is_html || p.status_code >= 400).map((p) => p.id);
    expect(missing.length).toBeGreaterThan(0);
    let started = 0;
    const asked = requestThumbnails(
      scan.id,
      { pageIds: [...missing.slice(0, 2), ...broken.slice(0, 1)] },
      {
        db,
        start: () => started++,
      },
    );
    expect(started).toBe(1);
    expect(asked.pending.sort()).toEqual(missing.slice(0, 2).sort());
    expect(asked.failed).toEqual(broken.slice(0, 1));
    const job = db.prepare("SELECT payload_json FROM jobs WHERE type = 'page.thumbnails'").get();
    await runThumbnailJob(db, JSON.parse(job.payload_json), {
      guard: site.guard,
      artifactRoot: root,
      browserChannel: "chrome",
    });
    const after = getThumbnails(scan.id, { db });
    expect(after.pending).toEqual([]);
    for (const id of missing.slice(0, 2)) expect(after.ready[id]).toMatch(/^art_/);
    // Asking again doesn't queue anything new.
    requestThumbnails(scan.id, { pageIds: missing.slice(0, 2) }, { db, start: () => started++ });
    expect(started).toBe(1);
    expect(buildScanSnapshot(db, scan.id).pages.filter((p) => p.thumbnail)).toHaveLength(7);
  }, 90000);
});
