/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { analyzeSnapshot } from "@/features/analysis/rules.js";
import { seededRange } from "@/features/world/engine/random.js";
import { measured, unavailable } from "@/types/common.js";

import { demoSections } from "./sections.js";

/**
 * Builds a demo SiteSnapshot from a compact description. Everything it
 * produces carries `source: "demo"`. Values that a real scan would measure
 * (word counts, scores, response times) are generated deterministically from
 * the page path so the demo is stable — and they are presented in the UI as
 * demo values, never as measurements of a real site.
 *
 * @typedef {object} DemoPageOptions
 * @property {number} [status] HTTP status (default 200).
 * @property {number} [words] Word count override.
 * @property {boolean} [noDescription] Page has no meta description.
 * @property {string | null} [title] Explicit title override (null = missing title).
 * @property {boolean} [noH1]
 * @property {number} [images]
 * @property {number} [missingAlt] Images without alt text.
 * @property {number} [responseTimeMs]
 * @property {boolean} [perfUnmeasured] Performance was not measured for this page.
 * @property {number} [external] External links on the page.
 *
 * @typedef {[path: string, title: string | null, options?: DemoPageOptions]} DemoPageSpec
 *
 * @typedef {object} DemoSiteSpec
 * @property {string} siteId
 * @property {string} name
 * @property {string} rootUrl Root URL without trailing slash.
 * @property {string} description
 * @property {string} capturedAt
 * @property {DemoPageSpec[]} pages
 * @property {string[]} nav Paths linked from every page's main menu.
 * @property {string[]} footer Paths linked from every page's footer.
 * @property {[from: string, to: string, anchor: string][]} links In-content links.
 */

const NOT_MEASURED = "Not measured in this demo snapshot.";

export function pageIdFor(path) {
  return path === "/" ? "home" : path.slice(1).replaceAll("/", "~");
}

/** @param {DemoSiteSpec} spec @returns {import("@/types/website.js").SiteSnapshot} */
export function defineDemoSite(spec) {
  const byPath = new Map();
  const pages = spec.pages.map(([path, title, options = {}]) => {
    const page = createPage(spec, path, title, options);
    if (byPath.has(path)) throw new Error(`Duplicate demo path ${path}`);
    byPath.set(path, page);
    return page;
  });

  const links = [];
  const add = (fromPath, toPath, linkType, anchorText) => {
    const from = byPath.get(fromPath);
    const to = byPath.get(toPath);
    if (!from) throw new Error(`Demo link from unknown path ${fromPath}`);
    if (!to) throw new Error(`Demo link to unknown path ${toPath}`);
    if (from.statusCode >= 400 || from === to) return;
    links.push({
      id: `l${links.length}`,
      sourcePageId: from.id,
      targetPageId: to.id,
      targetUrl: to.url,
      anchorText,
      linkType,
    });
  };

  for (const [path] of spec.pages) {
    for (const navPath of spec.nav) add(path, navPath, "navigation", titleOf(byPath, navPath));
    for (const footerPath of spec.footer) add(path, footerPath, "footer", titleOf(byPath, footerPath));
    // Section pages list their children; children link back via breadcrumbs.
    const parent = parentPath(path);
    if (parent && byPath.has(parent) && byPath.get(path).statusCode < 400) {
      add(parent, path, "content", titleOf(byPath, path));
      add(path, parent, "breadcrumb", titleOf(byPath, parent));
    }
  }
  for (const [from, to, anchor] of spec.links) add(from, to, "content", anchor);

  // Page structure (header / content sections / footer) with links assigned.
  const rootUrl = `${spec.rootUrl}/`;
  const childPrefixes = new Set();
  for (const [path] of spec.pages) {
    const parts = path.split("/").filter(Boolean);
    for (let i = 1; i < parts.length; i++) childPrefixes.add(`/${parts.slice(0, i).join("/")}`);
  }
  const outgoingByPage = new Map(pages.map((p) => [p.id, []]));
  for (const link of links) outgoingByPage.get(link.sourcePageId).push(link);
  for (const [path] of spec.pages) {
    const page = byPath.get(path);
    page.sections = demoSections(page, outgoingByPage.get(page.id), {
      isRoot: path === "/",
      hasChildren: childPrefixes.has(path),
      rootUrl,
    });
  }

  /** @type {import("@/types/website.js").SiteSnapshot} */
  const snapshot = {
    siteId: spec.siteId,
    name: spec.name,
    rootUrl: `${spec.rootUrl}/`,
    description: spec.description,
    capturedAt: spec.capturedAt,
    pages,
    links,
    issues: [],
    source: "demo",
  };
  snapshot.issues = analyzeSnapshot(snapshot).map((issue) => ({ ...issue, source: "demo" }));
  return snapshot;
}

function createPage(spec, path, title, options) {
  const key = `${spec.siteId}${path}`;
  const status = options.status ?? 200;
  const ok = status < 400;
  const at = spec.capturedAt;
  const depthHint = path === "/" ? 0 : path.split("/").length - 1;
  const words =
    options.words ?? Math.round(seededRange(`${key}:w`, 220, 1400) * (depthHint >= 2 ? 1.35 : 0.8));
  const images = options.images ?? Math.round(seededRange(`${key}:img`, 1, 9));
  const missingAlt = options.missingAlt ?? 0;
  const noH1 = options.noH1 ?? false;
  const rt = options.responseTimeMs ?? Math.round(seededRange(`${key}:rt`, 160, 820));

  const a11y = ok
    ? measured(
        Math.max(38, Math.round(97 - missingAlt * 7 - (noH1 ? 6 : 0) - seededRange(`${key}:a`, 0, 9))),
        at,
      )
    : unavailable("Error pages are not audited.");
  const perf =
    !ok || options.perfUnmeasured
      ? unavailable(ok ? NOT_MEASURED : "Error pages are not measured.")
      : measured(Math.round(seededRange(`${key}:p`, 48, 99)), at);

  return {
    id: pageIdFor(path),
    url: path === "/" ? `${spec.rootUrl}/` : `${spec.rootUrl}${path}`,
    title: ok ? (options.title === undefined ? title : options.title) : "Page not found",
    description: ok && !options.noDescription ? `${title} — ${spec.name}.` : null,
    statusCode: status,
    contentLength: ok ? words * 7 : 1200,
    language: "en",
    metrics: {
      wordCount: ok ? measured(words, at) : measured(40, at),
      headingCount: ok ? measured(Math.max(1, Math.round(words / 180)), at) : measured(1, at),
      h1Count: measured(ok && !noH1 ? 1 : ok ? 0 : 1, at),
      imageCount: measured(ok ? images : 0, at),
      imagesMissingAlt: measured(ok ? missingAlt : 0, at),
      externalLinks: measured(ok ? (options.external ?? Math.round(seededRange(`${key}:x`, 0, 4))) : 0, at),
      responseTimeMs: measured(rt, at),
      accessibilityScore: a11y,
      performanceScore: perf,
    },
    source: "demo",
  };
}

function parentPath(path) {
  if (path === "/") return null;
  const parts = path.split("/").filter(Boolean);
  return parts.length === 1 ? "/" : `/${parts.slice(0, -1).join("/")}`;
}

function titleOf(byPath, path) {
  return byPath.get(path)?.title ?? path;
}
