/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { classifyPage } from "@/features/world/graph/classify.js";
import { createRng, hashString } from "@/features/world/engine/random.js";

/**
 * Demo page sections. A real scan derives the same structure from the DOM:
 * the header/nav landmark, one section per H2 inside <main>, and the footer
 * landmark — with every link assigned to the section it appears in.
 *
 * Section contract (`page.sections`):
 *   { id, heading, kind: "header" | "content" | "footer", wordCount, imageCount, linkIds }
 */

const TEMPLATES = {
  homepage: ["Welcome", "Featured", "Latest stories", "Why us"],
  category: ["Introduction", "In this section", "Highlights"],
  product: ["Overview", "Features", "Specifications", "Care", "Related"],
  article: ["Introduction", "Before you start", "The details", "What we learned", "Further reading"],
  documentation: ["Overview", "What you need", "Step by step", "Troubleshooting"],
  support: ["Summary", "Details", "Still need help?"],
  contact: ["Get in touch", "Find us"],
  landing: ["Hero", "Benefits", "How it works", "Get started"],
  account: ["Sign in"],
  utility: ["Main content"],
  unknown: ["Main content", "More"],
};

/**
 * @param {import("@/types/website.js").Page} page
 * @param {import("@/types/website.js").PageLink[]} outgoing Links found on this page.
 * @param {{ isRoot: boolean, hasChildren: boolean, rootUrl: string }} context
 */
export function demoSections(page, outgoing, context) {
  if (page.statusCode >= 400) {
    return [
      {
        id: `${page.id}#main`,
        heading: "Page not found",
        kind: "content",
        wordCount: 40,
        imageCount: 0,
        linkIds: [],
      },
    ];
  }

  const { pageType } = classifyPage(page.url, context);
  const rng = createRng(hashString(`${page.id}:sections`));
  let headings = TEMPLATES[pageType] ?? TEMPLATES.unknown;
  if (pageType === "article" || pageType === "product") {
    // Vary the length a little so houses of one type aren't identical inside.
    headings = headings.slice(0, Math.max(3, headings.length - Math.floor(rng() * 2)));
  }

  const words = page.metrics.wordCount.value ?? 0;
  const images = page.metrics.imageCount.value ?? 0;
  const weights = headings.map(() => 0.5 + rng());
  const total = weights.reduce((a, b) => a + b, 0);

  const content = headings.map((heading, i) => ({
    id: `${page.id}#s${i}`,
    heading,
    kind: "content",
    wordCount: Math.max(20, Math.round((words * weights[i]) / total)),
    imageCount: 0,
    linkIds: [],
  }));
  for (let i = 0; i < images; i++) content[Math.floor(rng() * content.length)].imageCount++;

  const header = {
    id: `${page.id}#header`,
    heading: "Header & menu",
    kind: "header",
    wordCount: 0,
    imageCount: 0,
    linkIds: [],
  };
  const footer = {
    id: `${page.id}#footer`,
    heading: "Footer",
    kind: "footer",
    wordCount: 0,
    imageCount: 0,
    linkIds: [],
  };

  // Section pages list their children in a listing section when the template has one.
  const listing = content.find(
    (s) => s.heading === "In this section" || s.heading === "Related" || s.heading === "Further reading",
  );
  outgoing.forEach((link, i) => {
    if (link.linkType === "navigation" || link.linkType === "breadcrumb") header.linkIds.push(link.id);
    else if (link.linkType === "footer") footer.linkIds.push(link.id);
    else {
      const target =
        listing && rng() < 0.55
          ? listing
          : content[(i + Math.floor(rng() * content.length)) % content.length];
      target.linkIds.push(link.id);
    }
  });

  return [header, ...content, footer];
}
