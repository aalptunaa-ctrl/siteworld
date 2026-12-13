/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createHash } from "node:crypto";

import * as cheerio from "cheerio";

import { isInternalUrl, normalizeUrl } from "@/features/world/graph/url.js";

import { HTML_MARKERS } from "../analysis/tech-signatures.js";

import { textStats } from "./text-stats.js";

/**
 * Everything the crawler reads from one HTML document. Pure: (html, url) in,
 * plain data out — the same function runs on raw HTML and on the DOM a
 * browser rendered.
 */

const SKIP_TEXT = new Set(["script", "style", "noscript", "template", "svg", "head"]);
const CHROME = "header, nav, footer, [role=banner], [role=navigation], [role=contentinfo]";
const BREADCRUMB = "[aria-label*=breadcrumb i], .breadcrumb, .breadcrumbs, [itemtype*=BreadcrumbList]";

export function extractPage(html, pageUrl, rootUrl) {
  const $ = cheerio.load(html);
  const base = resolveBase($, pageUrl);

  const title = clean($("head > title").first().text()) || null;
  const description = clean($('meta[name="description" i]').attr("content")) || null;
  const canonicalHref = $('link[rel~="canonical" i]').attr("href");
  const canonical = canonicalHref ? normalizeUrl(canonicalHref, base) : null;
  const lang = clean($("html").attr("lang")) || null;
  const metaRobots = clean($('meta[name="robots" i]').attr("content"))?.toLowerCase() || null;

  const headings = $("h1, h2, h3, h4, h5, h6")
    .map((_, el) => ({ level: Number(el.tagName.slice(1)), text: clean($(el).text()).slice(0, 200) }))
    .get();
  const images = $("img");
  const imagesMissingAlt = images.filter((_, el) => $(el).attr("alt") === undefined).length;

  const og = {};
  $('meta[property^="og:" i]').each((_, el) => {
    og[$(el).attr("property").toLowerCase()] = clean($(el).attr("content"));
  });
  const twitter = {};
  $('meta[name^="twitter:" i]').each((_, el) => {
    twitter[$(el).attr("name").toLowerCase()] = clean($(el).attr("content"));
  });
  const structuredDataCount = $('script[type="application/ld+json" i]').length + $("[itemscope]").length;

  // ── Links, classified by where they sit on the page ─────────────────────
  const links = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href").trim();
    if (!href || href.startsWith("#") || /^(javascript|mailto|tel|sms|data):/i.test(href)) return;
    const normalized = normalizeUrl(href, base);
    if (!normalized) return;
    const node = $(el);
    const rel = (node.attr("rel") ?? "").toLowerCase();
    const linkType = node.closest(BREADCRUMB).length
      ? "breadcrumb"
      : node.closest("footer, [role=contentinfo]").length
        ? "footer"
        : node.closest("header, nav, [role=banner], [role=navigation]").length
          ? "navigation"
          : "content";
    links.push({
      href: new URL(href, base).href,
      normalized,
      internal: isInternalUrl(normalized, rootUrl),
      anchor:
        clean(node.text()).slice(0, 200) ||
        clean(node.attr("aria-label")) ||
        clean(node.find("img").attr("alt")) ||
        null,
      rel: rel || null,
      nofollow: rel.split(/\s+/).includes("nofollow"),
      linkType,
    });
  });
  const linkIndex = new Map();
  links.forEach((l, i) => {
    const list = linkIndex.get(l.href) ?? [];
    list.push(i);
    linkIndex.set(l.href, list);
  });

  // ── Sections: header/menu, one per H2 in the main content, footer ───────
  const header = { heading: "Header & menu", kind: "header", wordCount: 0, imageCount: 0, links: [] };
  const footer = { heading: "Footer", kind: "footer", wordCount: 0, imageCount: 0, links: [] };
  links.forEach((l, i) => {
    if (l.linkType === "footer") footer.links.push(i);
    else if (l.linkType === "navigation" || l.linkType === "breadcrumb") header.links.push(i);
  });

  const h1 = headings.find((h) => h.level === 1)?.text;
  const content = [
    { heading: h1 || "Introduction", kind: "content", wordCount: 0, imageCount: 0, links: [] },
  ];
  const root = $("main").first().length ? $("main").first() : $("body");
  const usedLinks = new Set();
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.type === "text") {
        content.at(-1).wordCount += countWords(node.data);
        continue;
      }
      if (node.type !== "tag" || SKIP_TEXT.has(node.name)) continue;
      if ($(node).is(CHROME) && root.is("body")) continue;
      if (node.name === "h2") {
        content.push({
          heading: clean($(node).text()).slice(0, 120) || "Section",
          kind: "content",
          wordCount: 0,
          imageCount: 0,
          links: [],
        });
      }
      if (node.name === "img") content.at(-1).imageCount++;
      if (node.name === "a" && node.attribs?.href) {
        let abs = null;
        try {
          abs = new URL(node.attribs.href.trim(), base).href;
        } catch {
          // ignore unparsable hrefs
        }
        const candidates = abs ? (linkIndex.get(abs) ?? []) : [];
        const i = candidates.find(
          (c) => !usedLinks.has(c) && links[c].linkType !== "footer" && links[c].linkType !== "navigation",
        );
        if (i !== undefined) {
          usedLinks.add(i);
          content.at(-1).links.push(i);
        }
      }
      walk(node.children ?? []);
    }
  };
  walk(root.get(0)?.children ?? []);
  // Content links outside <main> (e.g. sidebars) still belong to the page.
  links.forEach((l, i) => {
    if (l.linkType === "content" && !usedLinks.has(i)) content.at(-1).links.push(i);
  });
  const contentSections = content.filter(
    (s, i) => i > 0 || s.wordCount > 0 || s.links.length > 0 || s.imageCount > 0,
  );
  const wordCount = contentSections.reduce((sum, s) => sum + s.wordCount, 0);

  const bodyText = clean($("body").text());
  const tech = technicalFacts($, html, pageUrl, links);
  tech.content = contentFacts($, root, lang);
  tech.signals = techSignals($, html, base);
  tech.ux = uxFacts($, links, pageUrl);
  const scripts = $("script[src], script:not([src])").length;

  return {
    title,
    description,
    canonical,
    lang,
    metaRobots,
    headings,
    headingCount: headings.length,
    h1Count: headings.filter((h) => h.level === 1).length,
    imageCount: images.length,
    imagesMissingAlt,
    links,
    internalLinks: links.filter((l) => l.internal).length,
    externalLinks: links.filter((l) => !l.internal).length,
    sections: [header, ...contentSections, footer],
    wordCount,
    structuredDataCount,
    og,
    twitter,
    relNext: $('link[rel~="next" i]').attr("href") ?? null,
    relPrev: $('link[rel~="prev" i]').attr("href") ?? null,
    contentHash: createHash("sha1").update(bodyText.replace(/\s+/g, " ").toLowerCase()).digest("hex"),
    renderHint: renderHint($, wordCount, scripts),
    tech,
  };
}

const GENERIC_ANCHORS = new Set([
  "click here",
  "here",
  "read more",
  "more",
  "learn more",
  "link",
  "this",
  "continue",
  "details",
  "go",
]);
const MIXED_SELECTORS =
  "img[src], script[src], link[rel~=stylesheet i][href], iframe[src], video[src], audio[src], source[src], embed[src]";

/** Facts used by the technical and SEO analyzers. */
function technicalFacts($, html, pageUrl, links) {
  const head = $("head");
  const https = pageUrl.startsWith("https:");
  const mixed = [];
  if (https) {
    $(MIXED_SELECTORS).each((_, el) => {
      const value = $(el).attr("src") ?? $(el).attr("href");
      if (value && /^http:\/\//i.test(value.trim()) && mixed.length < 10)
        mixed.push({ tag: el.tagName, url: value.trim().slice(0, 300) });
    });
  }
  const formats = {};
  $("img[src]").each((_, el) => {
    const src = ($(el).attr("src") ?? "").split(/[?#]/)[0].toLowerCase();
    const ext =
      /\.(jpe?g|png|gif|webp|avif|svg)$/.exec(src)?.[1]?.replace("jpeg", "jpg") ??
      (src.startsWith("data:") ? "inline" : "other");
    formats[ext] = (formats[ext] ?? 0) + 1;
  });
  const charsetMeta =
    $("meta[charset]").attr("charset") ??
    /charset=([^;]+)/i.exec($('meta[http-equiv="content-type" i]').attr("content") ?? "")?.[1];
  return {
    doctype: /^\s*(<!--[\s\S]*?-->\s*)*<!doctype html/i.test(html),
    viewport: $('meta[name="viewport" i]').attr("content") ?? null,
    charset: charsetMeta ? charsetMeta.trim().toLowerCase() : null,
    domElements: $("*").length,
    htmlBytes: Buffer.byteLength(html),
    hreflang: $('link[rel~="alternate" i][hreflang]').length,
    iframes: $("iframe").length,
    metaRefresh: $('meta[http-equiv="refresh" i]').attr("content") ?? null,
    renderBlockingScripts: head
      .find("script[src]")
      .filter((_, el) => !$(el).is("[async], [defer], [type=module]")).length,
    renderBlockingStyles: head
      .find("link[rel~=stylesheet i]")
      .filter((_, el) => ($(el).attr("media") ?? "all") !== "print").length,
    imagesWithoutDimensions: $("img").filter((_, el) => !$(el).attr("width") || !$(el).attr("height")).length,
    imagesLazy: $("img[loading=lazy i]").length,
    imageFormats: formats,
    mixedContent: mixed,
    favicon: $('link[rel~="icon" i]').length > 0,
    h1Texts: $("h1")
      .map((_, el) => clean($(el).text()).slice(0, 120))
      .get(),
    genericAnchors: links
      .filter((l) => l.linkType === "content" && l.anchor && GENERIC_ANCHORS.has(l.anchor.toLowerCase()))
      .map((l) => l.anchor)
      .slice(0, 10),
    emptyAnchors: links.filter((l) => !l.anchor).length,
  };
}

const TEXT_BLOCKS = "p, li:not(:has(p, li)), blockquote:not(:has(p)), dd, figcaption, td:not(:has(p))";

/** Text statistics of the main content and the dates the page declares. */
function contentFacts($, root, lang) {
  const paragraphs = [];
  root.find(TEXT_BLOCKS).each((_, el) => {
    const node = $(el);
    if (root.is("body") && node.closest(CHROME).length) return;
    const text = clean(node.text());
    if (text) paragraphs.push(text.slice(0, 5000));
  });
  const stats = textStats(paragraphs.slice(0, 800), lang);
  const ld = $('script[type="application/ld+json" i]')
    .map((_, el) => $(el).text())
    .get()
    .join("\n");
  const pick = (re) => re.exec(ld)?.[1] ?? null;
  return {
    ...stats,
    published:
      clean($('meta[property="article:published_time" i]').attr("content")) ||
      pick(/"datePublished"\s*:\s*"([^"]{8,40})"/) ||
      null,
    modified:
      clean($('meta[property="article:modified_time" i]').attr("content")) ||
      pick(/"dateModified"\s*:\s*"([^"]{8,40})"/) ||
      null,
  };
}

/** Raw signals for technology detection (see analysis/tech-signatures.js). */
function techSignals($, html, base) {
  const abs = (v) => {
    try {
      return new URL(v.trim(), base).href.slice(0, 300);
    } catch {
      return null;
    }
  };
  const scripts = $("script[src]")
    .map((_, el) => abs($(el).attr("src")))
    .get()
    .filter(Boolean);
  const styles = $('link[rel~="stylesheet" i][href]')
    .map((_, el) => abs($(el).attr("href")))
    .get()
    .filter(Boolean);
  const head = html.length > 400_000 ? html.slice(0, 400_000) : html;
  return {
    generator: clean($('meta[name="generator" i]').attr("content")).slice(0, 120) || null,
    scripts: [...new Set(scripts)].slice(0, 60),
    styles: [...new Set(styles)].slice(0, 30),
    markers: Object.entries(HTML_MARKERS)
      .filter(([, re]) => re.test(head))
      .map(([id]) => id),
  };
}

/** Facts for UX and security rules that don't need a browser. */
function uxFacts($, links, pageUrl) {
  const https = pageUrl.startsWith("https:");
  const forms = $("form");
  const insecureForms = [];
  forms.each((_, el) => {
    const action = ($(el).attr("action") ?? "").trim();
    if (https && /^http:\/\//i.test(action)) insecureForms.push(action.slice(0, 200));
  });
  return {
    hasNav: $("nav, [role=navigation]").length > 0 || links.some((l) => l.linkType === "navigation"),
    hasSearch:
      $('input[type="search" i], [role=search], form[action*="search" i], input[name="q"], input[name="s"]')
        .length > 0,
    links: links.length,
    forms: forms.length,
    insecureForms,
    passwordOnHttp: !https && $('input[type="password" i]').length > 0,
    blankTargets: $('a[target="_blank" i]').length,
    autoplayMedia: $("video[autoplay]:not([muted]), audio[autoplay]").length,
    cspMeta: clean($('meta[http-equiv="content-security-policy" i]').attr("content")).slice(0, 2000) || null,
  };
}

/**
 * Does this HTML look rendered by client-side JavaScript? Then the crawler
 * renders it in a browser before trusting the content.
 */
function renderHint($, wordCount, scripts) {
  if (scripts === 0) return null;
  const appRoot = $("#root, #app, #__next, #__nuxt, [data-reactroot], app-root, #svelte").first();
  if (appRoot.length && clean(appRoot.text()).length < 40) return "empty application root";
  if (wordCount < 30 && $("a[href]").length < 3) return "almost no text or links without JavaScript";
  if (/enable javascript|requires javascript|javascript is (disabled|required)/i.test($("noscript").text()))
    return "page asks for JavaScript";
  return null;
}

function resolveBase($, pageUrl) {
  const href = $("base[href]").attr("href");
  if (!href) return pageUrl;
  try {
    return new URL(href, pageUrl).href;
  } catch {
    return pageUrl;
  }
}

function clean(value) {
  return value === undefined || value === null ? "" : String(value).replace(/\s+/g, " ").trim();
}

function countWords(text) {
  const m = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return m ? m.length : 0;
}
