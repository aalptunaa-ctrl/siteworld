/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { haldenOutdoor } from "@/features/demo/fixtures/halden-outdoor.js";
import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { emptyFilters, useWorldStore } from "@/stores/world-store.js";

import { hasActiveFilters, matchesFilters, pagesWithBrokenLinks, scoreBand, searchNodes } from "./filters.js";

const graph = buildWebsiteGraph(haldenOutdoor);
const districts = new Map(graph.districts.map((d) => [d.id, d]));
const broken = pagesWithBrokenLinks(graph);

describe("search", () => {
  it("finds pages by title, URL path and district", () => {
    expect(searchNodes(graph.nodes, "ridgeline", districts)[0].title).toBe("Ridgeline 2P Tent");
    expect(searchNodes(graph.nodes, "/support/faq", districts)[0].id).toBe("support~faq");
    expect(searchNodes(graph.nodes, "documentation district", districts).length).toBeGreaterThan(0);
  });

  it("returns nothing for blank or unmatched queries", () => {
    expect(searchNodes(graph.nodes, "   ", districts)).toEqual([]);
    expect(searchNodes(graph.nodes, "zzzz-not-here", districts)).toEqual([]);
  });
});

describe("filters", () => {
  it("is inactive by default and matches everything", () => {
    expect(hasActiveFilters(emptyFilters)).toBe(false);
    expect(graph.nodes.every((n) => matchesFilters(n, emptyFilters, broken))).toBe(true);
  });

  it("filters by district, health, depth and broken links", () => {
    const only = (f) => graph.nodes.filter((n) => matchesFilters(n, { ...emptyFilters, ...f }, broken));
    expect(only({ districts: ["docs"] }).every((n) => n.districtId === "docs")).toBe(true);
    expect(only({ health: ["critical"] }).map((n) => n.statusCode)).toEqual([404, 404]);
    expect(only({ maxDepth: 0 }).map((n) => n.id)).toEqual(["home"]);
    expect(only({ brokenLinksOnly: true }).length).toBe(broken.size);
  });

  it("bands scores and keeps missing data out of every band", () => {
    expect(scoreBand({ status: "measured", value: 95 })).toBe("good");
    expect(scoreBand({ status: "measured", value: 75 })).toBe("fair");
    expect(scoreBand({ status: "measured", value: 40 })).toBe("poor");
    expect(scoreBand({ status: "unavailable", reason: "" })).toBe("unknown");
  });
});

describe("world store", () => {
  it("selects, focuses and closes with Escape", () => {
    const store = useWorldStore;
    store.getState().openWorld("t");
    store.getState().selectBuilding("b:home");
    expect(store.getState()).toMatchObject({ selectedBuildingId: "b:home", detailPanelOpen: true });
    expect(store.getState().cameraCommand).toMatchObject({ type: "focus-building", target: "b:home" });
    expect(store.getState().escape()).toBe(true);
    expect(store.getState()).toMatchObject({ selectedBuildingId: null, detailPanelOpen: false });
    expect(store.getState().escape()).toBe(false);
  });

  it("issues a new camera command each time", () => {
    const store = useWorldStore;
    store.getState().fitCity();
    const first = store.getState().cameraCommand.nonce;
    store.getState().fitCity();
    expect(store.getState().cameraCommand.nonce).toBe(first + 1);
  });

  it("resets state when another world opens", () => {
    const store = useWorldStore;
    store.getState().setMode("health");
    store.getState().openWorld("other");
    expect(store.getState().mode).toBe("city");
  });
});

describe("score filter", () => {
  const node = (scores, metrics = {}) => ({
    id: "p",
    districtId: "d",
    pageType: "article",
    health: "healthy",
    importance: 0.5,
    depth: 1,
    issues: [],
    source: "scan",
    analysis: { scores },
    metrics: {
      accessibilityScore: { status: "unavailable" },
      performanceScore: { status: "unavailable" },
      ...metrics,
    },
  });
  const base = {
    districts: [],
    pageTypes: [],
    health: [],
    minImportance: 0,
    maxDepth: null,
    brokenLinksOnly: false,
  };
  it("keeps pages at or below the threshold and never matches unmeasured pages", () => {
    const f = { ...base, scoreCategory: "seo", maxScore: 70 };
    expect(matchesFilters(node({ seo: 60 }), f, new Set())).toBe(true);
    expect(matchesFilters(node({ seo: 85 }), f, new Set())).toBe(false);
    expect(matchesFilters(node({}), { ...f, scoreCategory: "accessibility" }, new Set())).toBe(false);
    expect(
      matchesFilters(
        node({}, { performanceScore: { status: "measured", value: 40 } }),
        { ...f, scoreCategory: "performance" },
        new Set(),
      ),
    ).toBe(true);
    expect(hasActiveFilters(f)).toBe(true);
  });
});
