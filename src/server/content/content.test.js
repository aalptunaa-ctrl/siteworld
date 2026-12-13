/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { existsSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openAuditBrowser } from "../analysis/browser-audits.js";
import { startFixtureSite } from "../testing/fixture-site.js";

import { extractPageContent, mediaUrls, toModel } from "./extract-content.js";

describe("content model", () => {
  it("links findings to the items and sections they were located in", () => {
    const model = toModel({
      url: "https://x/",
      title: "X",
      theme: {},
      sections: [
        {
          type: "hero",
          title: "Hi",
          selector: "main",
          rect: {},
          items: [{ type: "heading", text: "Hi", y: 0 }],
        },
      ],
      located: [
        { id: "f1", section: 0, item: 0 },
        { id: "f2", section: 0, item: null },
        { id: "f3", section: null, item: null },
      ],
    });
    expect(model.sections[0].items[0]).toMatchObject({ id: "s0.0", findingIds: ["f1"] });
    expect(model.sections[0].findingIds).toEqual(["f2"]);
    expect(model.unlocated).toEqual(["f3"]);
    expect(model.sections[0].items[0].y).toBeUndefined();
  });
});

const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
describe.skipIf(!existsSync(chrome))("rendered content extraction (real Chrome)", () => {
  let site;
  let session;
  let model;
  beforeAll(async () => {
    site = await startFixtureSite();
    session = await openAuditBrowser({
      channel: "chrome",
      userAgent: "SiteWorldBot/test",
      guard: site.guard,
    });
    model = await extractPageContent(session, `${site.origin}/shop`, {
      targets: [
        { id: "img-finding", selector: "section.products div.card:nth-of-type(2) img" },
        { id: "form-finding", selector: "#e" },
        { id: "nowhere", selector: "#does-not-exist" },
      ],
    });
  }, 60000);
  afterAll(async () => {
    await session.browser?.close();
    await site.close();
  });

  it("finds the page's sections in order, with their types", () => {
    expect(model.sections.map((s) => s.type)).toEqual([
      "navigation",
      "hero",
      "products",
      "stats",
      "faq",
      "contact",
      "footer",
    ]);
    expect(model.sections[1].title).toBe("Gear for every trail");
  });

  it("keeps the real content: products with prices, stats, FAQ answers, form fields", () => {
    const products = model.sections[2].items.filter((i) => i.type === "card");
    expect(products.map((p) => p.title)).toEqual([
      "Alpine Tent",
      "Trail Pack 30L",
      "Down Jacket",
      "Head Torch",
    ]);
    expect(products[0]).toMatchObject({ price: "USD 49.00", product: true });
    expect(products[0].image.src).toBe(`${site.origin}/p0.jpg`);
    const stats = model.sections[3].items.filter((i) => i.type === "stat");
    expect(stats.map((s) => s.value)).toEqual(["12k+", "98%", "35"]);
    const faq = model.sections[4].items.filter((i) => i.type === "faq");
    expect(faq[0]).toMatchObject({ question: "Do you ship abroad?", answer: "Yes, to 30 countries." });
    const form = model.sections[5].items.find((i) => i.type === "form");
    expect(form.fields.map((f) => [f.label, f.type, f.required])).toEqual([
      ["Name", "text", true],
      ["Email", "email", true],
      ["Message", "textarea", false],
    ]);
    expect(form.submitLabel).toBe("Send");
  });

  it("reads the theme from computed styles", () => {
    expect(model.theme.background).toBe("rgb(15, 23, 42)");
    expect(model.theme.fontFamily).toContain("Georgia");
    expect(model.theme.button.background).toBe("rgb(22, 163, 74)");
    expect(model.theme.logo).toMatchObject({ alt: "Trail logo" });
  });

  it("points findings at the element they are about", () => {
    const card = model.sections[2].items.find((i) => i.findingIds.includes("img-finding"));
    expect(card?.title).toBe("Trail Pack 30L");
    expect(model.sections[5].items.find((i) => i.findingIds.includes("form-finding"))?.type).toBe("form");
    expect(model.unlocated).toEqual(["nowhere"]);
  });

  it("lists exactly the media the proxy may serve", () => {
    const urls = mediaUrls(model);
    expect(urls.has(`${site.origin}/p3.jpg`)).toBe(true);
    expect(urls.has(`${site.origin}/logo.png`)).toBe(true);
    expect(urls.has("https://evil.example/x.png")).toBe(false);
  });
});
