/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { bfs, connectedComponents, findOrphans, pageRank } from "./algorithms.js";
import { buildWebsiteGraph } from "./build-graph.js";
import { classifyPage } from "./classify.js";
import { isInternalUrl, normalizeUrl } from "./url.js";

const adj = (entries) => new Map(entries);

describe("normalizeUrl", () => {
  it("lowercases host, drops default port, fragment and trailing slash", () => {
    expect(normalizeUrl("HTTPS://Example.COM:443/Docs/Intro/#setup")).toBe("https://example.com/Docs/Intro");
  });

  it("keeps the root slash", () => {
    expect(normalizeUrl("https://example.com")).toBe("https://example.com/");
  });

  it("removes tracking parameters but keeps and sorts meaningful ones", () => {
    expect(normalizeUrl("https://example.com/list?utm_source=x&page=2&lang=de&fbclid=1")).toBe(
      "https://example.com/list?lang=de&page=2",
    );
  });

  it("resolves relative URLs against a base", () => {
    expect(normalizeUrl("../pricing", "https://example.com/docs/api/")).toBe(
      "https://example.com/docs/pricing",
    );
  });

  it("rejects non-http protocols", () => {
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("mailto:hi@example.com")).toBeNull();
    expect(normalizeUrl("not a url")).toBeNull();
  });

  it("collapses duplicate slashes and normalizes encoding", () => {
    expect(normalizeUrl("https://example.com//a//b%20c/")).toBe("https://example.com/a/b%20c");
  });
});

describe("isInternalUrl", () => {
  it("treats www and apex as the same site, subdomains as external", () => {
    expect(isInternalUrl("https://www.example.com/a", "https://example.com/")).toBe(true);
    expect(isInternalUrl("https://blog.example.com/a", "https://example.com/")).toBe(false);
    expect(isInternalUrl("https://other.com/", "https://example.com/")).toBe(false);
  });
});

describe("bfs", () => {
  it("computes depth and parents and leaves unreachable nodes null", () => {
    const out = adj([
      ["a", ["b", "c"]],
      ["b", ["d"]],
      ["c", ["d"]],
      ["d", ["a"]],
      ["e", ["a"]],
    ]);
    const { depth, parent } = bfs(["a", "b", "c", "d", "e"], out, "a");
    expect(Object.fromEntries(depth)).toEqual({ a: 0, b: 1, c: 1, d: 2, e: null });
    expect(parent.get("d")).toBe("b");
  });
});

describe("pageRank", () => {
  it("sums to 1, handles cycles and dangling nodes, ranks hubs highest", () => {
    const out = adj([
      ["home", ["a", "b", "c"]],
      ["a", ["home"]],
      ["b", ["home", "a"]],
      ["c", []],
    ]);
    const rank = pageRank(["home", "a", "b", "c"], out);
    const total = [...rank.values()].reduce((s, v) => s + v, 0);
    expect(total).toBeCloseTo(1, 8);
    expect(rank.get("home")).toBeGreaterThan(rank.get("a"));
    expect(rank.get("a")).toBeGreaterThan(rank.get("c"));
  });
});

describe("connectedComponents and orphans", () => {
  it("finds isolated pages", () => {
    const out = adj([
      ["a", ["b"]],
      ["b", []],
      ["c", []],
    ]);
    expect(connectedComponents(["a", "b", "c"], out)).toEqual([["a", "b"], ["c"]]);
    expect(findOrphans(["a", "b", "c"], out, "a")).toEqual(["c"]);
  });
});

describe("classifyPage", () => {
  const root = "https://example.com";
  it("maps URL sections to districts and page types", () => {
    expect(classifyPage(`${root}/`, { isRoot: true, hasChildren: true })).toMatchObject({
      districtId: "main",
      pageType: "homepage",
    });
    expect(classifyPage(`${root}/products/tents`, { isRoot: false, hasChildren: true }).pageType).toBe(
      "category",
    );
    expect(classifyPage(`${root}/products/tents/x`, { isRoot: false, hasChildren: false }).pageType).toBe(
      "product",
    );
    expect(classifyPage(`${root}/blog/post`, { isRoot: false, hasChildren: false }).pageType).toBe("article");
    expect(classifyPage(`${root}/docs/a/b`, { isRoot: false, hasChildren: false }).pageType).toBe(
      "documentation",
    );
    expect(classifyPage(`${root}/contact`, { isRoot: false, hasChildren: false }).pageType).toBe("contact");
    expect(classifyPage(`${root}/account/login`, { isRoot: false, hasChildren: false }).pageType).toBe(
      "account",
    );
  });

  it("puts unrecognized sections in the fallback district instead of guessing", () => {
    expect(classifyPage(`${root}/changelog`, { isRoot: false, hasChildren: false })).toEqual({
      districtId: "other",
      pageType: "unknown",
      confident: false,
    });
  });
});

describe("buildWebsiteGraph", () => {
  const page = (id, path, statusCode = 200) => ({
    id,
    url: `https://example.com${path}`,
    title: id,
    description: null,
    statusCode,
    contentLength: null,
    language: null,
    metrics: { wordCount: { status: "unavailable", reason: "" } },
    source: "demo",
  });
  const link = (from, to, linkType = "content") => ({
    id: `${from}-${to}`,
    sourcePageId: from,
    targetPageId: to,
    targetUrl: "",
    anchorText: null,
    linkType,
  });
  const snapshot = {
    siteId: "t",
    name: "T",
    rootUrl: "https://example.com/",
    capturedAt: "",
    source: "demo",
    issues: [],
    pages: [
      page("home", "/"),
      page("dup", "/#top"),
      page("blog", "/blog"),
      page("post", "/blog/post/"),
      page("gone", "/blog/gone", 404),
      page("lonely", "/promo/x"),
    ],
    links: [
      link("home", "blog"),
      link("blog", "post"),
      link("blog", "post"),
      link("post", "home"),
      link("post", "post"),
      link("post", "gone"),
      link("dup", "blog"),
    ],
  };

  const graph = buildWebsiteGraph(snapshot);
  const node = (id) => graph.nodes.find((n) => n.id === id);

  it("merges duplicate URLs and drops self-links and repeated edges", () => {
    expect(graph.nodes.map((n) => n.id)).toEqual(["home", "blog", "post", "gone", "lonely"]);
    expect(graph.edges.map((e) => e.id)).toEqual([
      "e:home→blog",
      "e:blog→post",
      "e:post→home",
      "e:post→gone",
    ]);
  });

  it("computes depth, degrees, orphans and broken links", () => {
    expect(node("post").depth).toBe(2);
    expect(node("lonely").depth).toBeNull();
    expect(node("lonely").isOrphan).toBe(true);
    expect(node("home").inDegree).toBe(1);
    expect(graph.edges.find((e) => e.targetPageId === "gone").isBroken).toBe(true);
  });

  it("gives the root top importance and never reports missing data as healthy", () => {
    expect(node("home").importance).toBe(1);
    expect(node("gone").health).toBe("critical");
    expect(Math.max(...graph.nodes.filter((n) => n.id !== "home").map((n) => n.importance))).toBeLessThan(1);
  });

  it("groups pages into districts", () => {
    expect(graph.districts.map((d) => d.id)).toEqual(["main", "content"]);
    expect(node("lonely").districtId).toBe("main");
  });
});

describe("URL-section districts", () => {
  const p = (id, path) => ({
    id,
    url: `https://shop.example${path}`,
    title: id,
    description: "d",
    statusCode: 200,
    contentLength: null,
    language: null,
    metrics: { wordCount: { status: "unavailable", reason: "" } },
    source: "scan",
  });
  const graph = buildWebsiteGraph({
    siteId: "s",
    name: "S",
    rootUrl: "https://shop.example/",
    capturedAt: "",
    source: "scan",
    issues: [],
    links: [],
    pages: [p("home", "/"), p("a", "/catalogue/a"), p("b", "/catalogue/b"), p("c", "/lonely")],
  });

  it("groups unrecognized sections with 2+ pages by URL segment, leaves strays in Other", () => {
    expect(graph.districts.map((d) => [d.id, d.name, d.pageIds.length, d.isFallback])).toEqual([
      ["main", "Main District", 1, false],
      ["section:catalogue", "Catalogue", 2, false],
      ["other", "Other Pages", 1, true],
    ]);
  });
});
