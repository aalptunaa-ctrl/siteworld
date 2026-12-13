/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { measured } from "@/types/common.js";
import { createRng } from "@/features/world/engine/random.js";

/**
 * Synthetic site snapshots for engine tests and benchmarks: a home page,
 * `sections` top-level sections, and leaf pages spread across them with
 * random cross-links. Deterministic for a given size and seed.
 */
export function syntheticSnapshot(pageCount, { seed = 1, sections = 6, crossLinksPerPage = 2 } = {}) {
  const rng = createRng(seed);
  const at = "2026-01-01T00:00:00.000Z";
  const root = "https://synthetic.example";
  const sectionNames = [
    "products",
    "blog",
    "docs",
    "support",
    "about",
    "legal",
    "misc",
    "shop",
    "help",
  ].slice(0, sections);
  const paths = ["/", ...sectionNames.map((s) => `/${s}`)];
  while (paths.length < pageCount) {
    const section = sectionNames[Math.floor(rng() * sectionNames.length)];
    paths.push(`/${section}/page-${paths.length}`);
  }
  const pages = paths.map((path, i) => ({
    id: `p${i}`,
    url: `${root}${path}`,
    title: `Page ${i}`,
    description: `Description ${i}`,
    statusCode: rng() < 0.02 ? 404 : 200,
    contentLength: 4000,
    language: "en",
    metrics: {
      wordCount: measured(Math.round(100 + rng() * 3000), at),
      headingCount: measured(4, at),
      h1Count: measured(1, at),
      imageCount: measured(2, at),
      imagesMissingAlt: measured(0, at),
      externalLinks: measured(1, at),
      responseTimeMs: measured(300, at),
      accessibilityScore: measured(90, at),
      performanceScore: measured(80, at),
    },
    source: "demo",
  }));
  pages[0].statusCode = 200;

  const links = [];
  const link = (from, to, linkType) =>
    links.push({
      id: `l${links.length}`,
      sourcePageId: from,
      targetPageId: to,
      targetUrl: "",
      anchorText: null,
      linkType,
    });
  for (let i = 1; i <= sections; i++) link("p0", `p${i}`, "navigation");
  for (let i = sections + 1; i < pages.length; i++) {
    const section = paths[i].split("/")[1];
    const sectionIndex = sectionNames.indexOf(section) + 1;
    link(`p${sectionIndex}`, `p${i}`, "content");
    link(`p${i}`, "p0", "navigation");
    for (let k = 0; k < crossLinksPerPage; k++) {
      link(`p${i}`, `p${Math.floor(rng() * pages.length)}`, "content");
    }
  }

  return {
    siteId: `synthetic-${pageCount}-${seed}`,
    name: "Synthetic",
    rootUrl: `${root}/`,
    description: "",
    capturedAt: at,
    pages,
    links,
    issues: [],
    source: "demo",
  };
}
