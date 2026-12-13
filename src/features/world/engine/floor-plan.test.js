/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { haldenOutdoor } from "@/features/demo/fixtures/halden-outdoor.js";
import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";

import { planBuilding, planFloors, planRooms, structureModel } from "./floor-plan.js";

let n = 0;
const item = (type, extra = {}) => ({ id: `i${n}`, order: n++, type, findingIds: [], ...extra });
const section = (id, type, items, title = null) => ({ id, type, title, items, findingIds: [] });
const para = (words) => item("text", { text: Array.from({ length: words }, (_, i) => `word${i}`).join(" ") });

const shop = {
  version: 1,
  theme: {},
  sections: [
    section("s0", "navigation", [
      item("image", { role: "logo", src: "/l.png" }),
      item("link", { text: "Home", href: "/" }),
    ]),
    section(
      "s1",
      "hero",
      [item("heading", { level: 1, text: "Gear" }), para(20), item("button", { text: "Shop", href: "/s" })],
      "Gear",
    ),
    section(
      "s2",
      "products",
      [
        item("heading", { level: 2, text: "Best sellers" }),
        ...Array.from({ length: 8 }, (_, i) => item("card", { title: `P${i}`, product: true, price: "$1" })),
      ],
      "Best sellers",
    ),
    section("s3", "cta", [item("button", { text: "Join" })]),
    section(
      "s4",
      "article",
      [
        item("heading", { level: 2, text: "Story" }),
        ...Array.from({ length: 12 }, () => para(60)),
        item("heading", { level: 3, text: "Part two" }),
        para(60),
      ],
      "Story",
    ),
    section("s5", "faq", [
      item("faq", { question: "Q1?", answer: "A1" }),
      item("faq", { question: "Q2?", answer: "A2" }),
    ]),
    section("s6", "footer", [item("link", { text: "Legal", href: "/legal" })]),
  ],
};

describe("floor planning", () => {
  it("one floor per meaningful section; entrance first, footer last, small blocks merged", () => {
    const floors = planFloors(shop).map((f) => f.map((s) => s.id));
    expect(floors).toEqual([["s0", "s1"], ["s2", "s3"], ["s4"], ["s5"], ["s6"]]);
  });

  it("rooms follow the content: showrooms of six products, chapters at sub-headings", () => {
    const products = planRooms(shop.sections[2]);
    expect(products.map((r) => [r.type, r.items.length])).toEqual([
      ["intro", 1],
      ["showroom", 6],
      ["showroom", 2],
    ]);
    const article = planRooms(shop.sections[4]);
    expect(article.length).toBeGreaterThan(1);
    expect(article.at(-1).title).toBe("Part two");
    // Every item is in exactly one room.
    const all = article.flatMap((r) => r.items.map((i) => i.id));
    expect(new Set(all).size).toBe(shop.sections[4].items.length);
  });

  it("places displays without overlap on each wall", () => {
    const building = planBuilding(shop);
    for (const floor of building.floors) {
      for (const room of floor.rooms) {
        for (const wall of ["back", "left", "right"]) {
          const spans = room.displays
            .filter((d) => d.wall === wall)
            .map((d) => {
              const c = wall === "back" ? d.position[0] : d.position[2];
              return [c - d.w / 2, c + d.w / 2];
            })
            .sort((a, b) => a[0] - b[0]);
          for (let k = 1; k < spans.length; k++)
            expect(spans[k][0]).toBeGreaterThanOrEqual(spans[k - 1][1] - 1e-6);
          for (const [a, b] of spans) {
            const half = (wall === "back" ? room.width : room.depth) / 2;
            expect(a).toBeGreaterThanOrEqual(-half);
            expect(b).toBeLessThanOrEqual(half);
          }
        }
      }
    }
    expect(building.floors.map((f) => f.index)).toEqual([0, 1, 2, 3, 4]);
    expect(building.height).toBeGreaterThan(0);
  });

  it("caps very long pages at twelve floors without dropping sections", () => {
    const long = {
      version: 1,
      sections: Array.from({ length: 30 }, (_, i) =>
        section(`s${i}`, "content", [para(80), para(80), para(80)], `S${i}`),
      ),
    };
    const floors = planFloors(long);
    expect(floors.length).toBe(12);
    expect(floors.flat().length).toBe(30);
  });

  it("demo pages get a structure-only building — counts, never invented text", () => {
    const graph = buildWebsiteGraph(haldenOutdoor);
    const node = graph.nodes.find((x) => x.id === graph.rootPageId);
    const model = structureModel(node);
    expect(model.structureOnly).toBe(true);
    expect(model.sections.every((s) => s.items.length === 0)).toBe(true);
    const building = planBuilding(model);
    expect(building.structureOnly).toBe(true);
    expect(building.floors.length).toBeGreaterThan(0);
    expect(building.floors.flatMap((f) => f.rooms).every((r) => r.displays.length === 0)).toBe(true);
  });
});

describe("section screenshots in rooms", () => {
  it("hangs the section's screenshot in its first room only, and indexes it", async () => {
    const { itemIndex, planRooms } = await import("./floor-plan.js");
    const s = {
      ...section(
        "s9",
        "products",
        Array.from({ length: 8 }, (_, i) => item("card", { title: `P${i}`, product: true })),
      ),
      screenshot: "art_123456",
      rect: { w: 1366, h: 900 },
    };
    const rooms = planRooms(s);
    expect(rooms[0].items[0]).toMatchObject({ type: "screenshot", artifact: "art_123456" });
    expect(rooms.slice(1).every((r) => r.items.every((i) => i.type !== "screenshot"))).toBe(true);
    expect(itemIndex({ sections: [s] }).get("s9.shot").item.artifact).toBe("art_123456");
  });
});
