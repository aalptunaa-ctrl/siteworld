/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { generateWorld } from "@/features/world/engine/generate-world.js";

import { haldenOutdoor } from "./fixtures/halden-outdoor.js";
import { quillDocs } from "./fixtures/quill-docs.js";
import { demoWorlds } from "./index.js";

describe("demo fixtures", () => {
  it("Halden has at least 50 pages and every entity is labelled demo", () => {
    expect(haldenOutdoor.pages.length).toBeGreaterThanOrEqual(50);
    for (const snapshot of [haldenOutdoor, quillDocs]) {
      expect(snapshot.source).toBe("demo");
      expect(snapshot.pages.every((p) => p.source === "demo")).toBe(true);
      expect(snapshot.issues.every((i) => i.source === "demo")).toBe(true);
    }
  });

  it("links only point at pages that exist", () => {
    const ids = new Set(haldenOutdoor.pages.map((p) => p.id));
    expect(haldenOutdoor.links.every((l) => ids.has(l.sourcePageId) && ids.has(l.targetPageId))).toBe(true);
  });

  it("contains the deliberate findings", () => {
    const graph = buildWebsiteGraph(haldenOutdoor);
    expect(graph.edges.filter((e) => e.isBroken).length).toBeGreaterThanOrEqual(3);
    expect(graph.nodes.filter((n) => n.isOrphan).map((n) => n.id)).toEqual(["promo~summer-trail-pass"]);
    const rules = new Set(haldenOutdoor.issues.map((i) => i.ruleId));
    for (const rule of [
      "http-error-status",
      "broken-internal-link",
      "missing-meta-description",
      "image-alt",
      "missing-h1",
      "slow-response",
      "duplicate-title",
      "orphan-page",
    ]) {
      expect(rules.has(rule), rule).toBe(true);
    }
  });

  it("spans all main districts and the fallback district is used only when needed", () => {
    const halden = buildWebsiteGraph(haldenOutdoor);
    expect(halden.districts.map((d) => d.id)).toEqual([
      "main",
      "products",
      "content",
      "docs",
      "support",
      "utility",
    ]);
    const quill = buildWebsiteGraph(quillDocs);
    expect(quill.districts.find((d) => d.id === "other").pageIds).toEqual(["changelog"]);
  });

  it("every registered demo world loads and generates", async () => {
    for (const entry of demoWorlds) {
      const snapshot = await entry.load();
      const world = generateWorld(buildWebsiteGraph(snapshot));
      expect(world.source).toBe("demo");
      expect(world.buildings.length).toBe(snapshot.pages.length);
    }
  });
});
