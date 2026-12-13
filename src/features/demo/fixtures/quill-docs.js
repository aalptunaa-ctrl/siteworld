/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { defineDemoSite } from "../define-site.js";

/**
 * Small fictional developer-docs site — shows how SiteWorld renders a site
 * with only a handful of pages. Uses the reserved `.example` TLD.
 */
export const quillDocs = defineDemoSite({
  siteId: "demo-quill-docs",
  name: "Quill",
  rootUrl: "https://quill.example",
  description: "A fictional open-source editor library: docs, API reference, a small blog and pricing.",
  capturedAt: "2026-10-30T14:30:00.000Z",
  pages: [
    ["/", "Quill — a tiny rich-text engine", { words: 820, images: 6 }],
    ["/docs", "Documentation", { words: 360 }],
    ["/docs/getting-started", "Getting started", {}],
    ["/docs/getting-started/install", "Installation", { words: 640 }],
    ["/docs/getting-started/quickstart", "Quickstart", { words: 1180 }],
    ["/docs/api", "API reference", { words: 300 }],
    ["/docs/api/editor", "Editor", { words: 2400, noH1: true }],
    ["/docs/api/events", "Events", { words: 1650 }],
    ["/docs/api/errors", "Errors", { words: 980, noDescription: true }],
    ["/blog", "Blog", { words: 260 }],
    ["/blog/v2-release", "Quill 2.0 is out", { words: 1500, missingAlt: 2 }],
    ["/blog/roadmap", "Roadmap for 2027", { words: 1100 }],
    ["/pricing", "Pricing", { words: 540, responseTimeMs: 1550 }],
    ["/support", "Community support", { words: 420 }],
    ["/changelog", "Changelog", { words: 3900, images: 0, perfUnmeasured: true }],
    ["/legal/privacy", "Privacy", { words: 1800, images: 0 }],
  ],
  nav: ["/", "/docs", "/docs/api", "/blog", "/pricing"],
  footer: ["/support", "/legal/privacy"],
  links: [
    ["/", "/docs/getting-started/quickstart", "Start in 5 minutes"],
    ["/docs/getting-started/install", "/docs/getting-started/quickstart", "Next: quickstart"],
    ["/docs/getting-started/quickstart", "/docs/api/editor", "Editor API"],
    ["/docs/getting-started/quickstart", "/docs/api/events", "listen for changes"],
    ["/docs/api/editor", "/docs/api/events", "events"],
    ["/docs/api/editor", "/docs/api/errors", "errors"],
    ["/blog/v2-release", "/changelog", "full changelog"],
    ["/blog/v2-release", "/docs/getting-started/install", "upgrade guide"],
    ["/blog/roadmap", "/blog/v2-release", "2.0 release"],
  ],
});
