/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { generateWorld } from "@/features/world/engine/generate-world.js";

import { openDatabase } from "../db/index.js";
import {
  createScan,
  eventsAfter,
  frontierRows,
  getScan,
  listLinks,
  listPages,
  updateScan,
  upsertProject,
} from "../db/scan-repository.js";
import { resumeScan } from "../services/scan-service.js";
import { buildScanSnapshot } from "../services/snapshot.js";
import { startFixtureSite } from "../testing/fixture-site.js";

import { DEFAULT_LIMITS, runCrawl } from "./crawl.js";
import { extractPage } from "./extract.js";
import { groupFor, isAllowed, parseRobots, robotsFromResponse } from "./robots.js";
import { parseSitemap } from "./sitemap.js";

describe("robots.txt", () => {
  const txt = `User-agent: *\nDisallow: /private\nAllow: /private/ok\nDisallow: /*.json$\nCrawl-delay: 2\n\nUser-agent: SiteWorldBot\nDisallow: /no-bots\n\nSitemap: https://x.example/sitemap.xml`;
  const parsed = parseRobots(txt);

  it("picks the most specific group and reads sitemaps", () => {
    expect(groupFor(parsed, "SiteWorldBot").rules).toEqual([{ allow: false, pattern: "/no-bots" }]);
    expect(groupFor(parsed, "OtherBot").crawlDelay).toBe(2);
    expect(parsed.sitemaps).toEqual(["https://x.example/sitemap.xml"]);
  });

  it("applies longest-match with allow winning ties, and wildcards", () => {
    const g = groupFor(parsed, "OtherBot");
    expect(isAllowed(g, "/private/x")).toBe(false);
    expect(isAllowed(g, "/private/ok/page")).toBe(true);
    expect(isAllowed(g, "/data.json")).toBe(false);
    expect(isAllowed(g, "/data.json?x=1")).toBe(true);
    expect(isAllowed(g, "/public")).toBe(true);
  });

  it("follows RFC 9309 for missing and unreachable robots.txt", () => {
    expect(isAllowed(groupFor(robotsFromResponse(404, ""), "SiteWorldBot"), "/anything")).toBe(true);
    expect(isAllowed(groupFor(robotsFromResponse(503, ""), "SiteWorldBot"), "/anything")).toBe(false);
  });
});

describe("sitemap", () => {
  it("parses url sets and indexes", () => {
    const set = parseSitemap(
      Buffer.from(
        `<urlset><url><loc> https://a.example/x </loc><lastmod>2026-01-01</lastmod></url></urlset>`,
      ),
    );
    expect(set.urls).toEqual([{ loc: "https://a.example/x", lastmod: "2026-01-01" }]);
    const index = parseSitemap(
      Buffer.from(`<sitemapindex><sitemap><loc>https://a.example/s1.xml</loc></sitemap></sitemapindex>`),
    );
    expect(index.sitemaps).toEqual(["https://a.example/s1.xml"]);
  });
});

describe("extractPage", () => {
  const html = `<html lang="tr"><head><title> Hello  World </title><meta name="description" content="Desc">
    <link rel="canonical" href="/canon"><meta name="robots" content="NOINDEX"><script type="application/ld+json">{}</script></head>
    <body><header><nav><a href="/a">A</a></nav><nav aria-label="Breadcrumb"><a href="/">Home</a></nav></header>
    <main><h1>Title</h1><p>one two three</p><h2>Part</h2><p>four five</p><a href="/b">B</a><img src="x"><img src="y" alt=""></main>
    <footer><a href="https://ext.example/">Ext</a></footer></body></html>`;
  const page = extractPage(html, "https://site.example/page", "https://site.example/");

  it("reads metadata", () => {
    expect(page).toMatchObject({
      title: "Hello World",
      description: "Desc",
      canonical: "https://site.example/canon",
      lang: "tr",
      metaRobots: "noindex",
      structuredDataCount: 1,
      h1Count: 1,
      imageCount: 2,
      imagesMissingAlt: 1,
    });
  });

  it("classifies links by location and splits sections by H2", () => {
    expect(page.links.map((l) => [l.normalized, l.linkType, l.internal])).toEqual([
      ["https://site.example/a", "navigation", true],
      ["https://site.example/", "breadcrumb", true],
      ["https://site.example/b", "content", true],
      ["https://ext.example/", "footer", false],
    ]);
    expect(page.sections.map((s) => [s.kind, s.heading, s.wordCount, s.links])).toEqual([
      ["header", "Header & menu", 0, [0, 1]],
      ["content", "Title", 4, []],
      ["content", "Part", 4, [2]],
      ["footer", "Footer", 0, [3]],
    ]);
  });

  it("flags client-rendered pages", () => {
    const spa = extractPage(
      `<html><body><div id="root"></div><script src="/app.js"></script></body></html>`,
      "https://s.example/",
      "https://s.example/",
    );
    expect(spa.renderHint).toBe("empty application root");
  });
});

describe("runCrawl (fixture site)", () => {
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
  }, 30000);
  afterAll(() => site.close());

  const paths = () =>
    listPages(db, scan.id).map((p) => new URL(p.normalized_url).pathname + new URL(p.normalized_url).search);

  it("completes and finds linked, sitemap-only and error pages", () => {
    expect(getScan(db, scan.id).status).toBe("completed");
    expect(paths().sort()).toEqual(
      [
        "/",
        "/about",
        "/app",
        "/blog",
        "/blog/post-1",
        "/blog/post-2",
        "/blog?page=2",
        "/guide",
        "/hidden",
        "/legal",
        "/missing",
        "/secure",
      ].sort(),
    );
  });

  it("respects robots.txt and never follows redirects into private networks", () => {
    expect(site.requests.some((r) => r.startsWith("/private"))).toBe(false);
    const escape = frontierRows(db, scan.id).find((f) => f.normalized_url.endsWith("/escape"));
    expect(escape).toMatchObject({ status: "skipped", reason: "unsafe address" });
  });

  it("deduplicates tracking-parameter variants and resolves redirects", () => {
    expect(site.requests.filter((r) => r.startsWith("/blog/post-1"))).toHaveLength(1);
    const old = frontierRows(db, scan.id).find((f) => f.normalized_url.endsWith("/old"));
    expect(old.resolved_url).toBe(`${site.origin}/blog/post-2`);
    const post2 = listPages(db, scan.id).filter((p) => p.normalized_url.endsWith("/blog/post-2"));
    expect(post2).toHaveLength(1);
  });

  it("records external links without crawling them, and skips non-page files", () => {
    const links = listLinks(db, scan.id);
    expect(links.find((l) => l.target_url === "https://example.org/")).toMatchObject({ is_internal: 0 });
    expect(site.requests).not.toContain("/file.pdf");
  });

  it("marks pages that need JavaScript rendering", () => {
    expect(listPages(db, scan.id).find((p) => p.normalized_url.endsWith("/app"))).toMatchObject({
      render_reason: "empty application root",
      rendered: 0,
    });
  });

  it("produces a snapshot the existing graph and town engines accept", () => {
    const snapshot = buildScanSnapshot(db, scan.id);
    expect(snapshot.source).toBe("scan");
    const graph = buildWebsiteGraph(snapshot);
    const node = (path) => graph.nodes.find((n) => new URL(n.normalizedUrl).pathname === path);
    expect(node("/hidden").isOrphan).toBe(true);
    expect(node("/missing").health).toBe("critical");
    expect(graph.edges.some((e) => e.isBroken)).toBe(true);
    expect(node("/").sections.find((s) => s.heading === "Latest").links.length).toBeGreaterThan(0);
    const world = generateWorld(graph);
    expect(world.buildings).toHaveLength(graph.nodes.length);
  });

  it("emits ordered events from started to completed", () => {
    const events = eventsAfter(db, scan.id, 0, 10_000);
    expect(events[0].type).toBe("scan.started");
    expect(events.at(-1).type).toBe("scan.completed");
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i + 1));
  });
});

describe("cancel and resume", () => {
  it("stops on cancel and continues from the saved frontier on resume", async () => {
    const site = await startFixtureSite();
    try {
      const db = openDatabase(":memory:");
      const project = upsertProject(db, { host: "127.0.0.1", rootUrl: `${site.origin}/` });
      const scan = createScan(db, {
        projectId: project.id,
        requestedUrl: `${site.origin}/`,
        limits: { ...DEFAULT_LIMITS },
      });
      updateScan(db, scan.id, { cancelRequested: true });
      await runCrawl(db, scan.id, { guard: site.guard, renderer: null, delayMs: 0, analyze: false });
      expect(getScan(db, scan.id).status).toBe("cancelled");
      expect(listPages(db, scan.id)).toHaveLength(0);

      resumeScan(scan.id, { db, runner: () => {} });
      expect(getScan(db, scan.id)).toMatchObject({ status: "queued", cancelRequested: false });
      await runCrawl(db, scan.id, { guard: site.guard, renderer: null, delayMs: 0, analyze: false });
      expect(getScan(db, scan.id).status).toBe("completed");
      expect(listPages(db, scan.id).length).toBeGreaterThan(5);
      expect(site.requests.filter((r) => r === "/")).toHaveLength(1);
    } finally {
      await site.close();
    }
  }, 30000);
});
