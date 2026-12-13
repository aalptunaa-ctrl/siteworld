/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { finding } from "./catalog.js";
import { isNoindex } from "./technical.js";

const THIN_WORDS = 150;

/** SEO findings for one analyzable page (HTML, 2xx/3xx). */
export function seoPageFindings(page, ctx) {
  const out = [];
  const pageId = page.id;
  const url = page.final_url;
  const tech = page.meta?.tech;
  const isRoot = page.normalized_url === ctx.rootUrl;

  const title = page.title?.trim();
  if (!title) out.push(finding("title-missing", { pageId, evidence: { url } }));
  else {
    if (title.length < 15 || title.length > 60)
      out.push(
        finding("title-length", {
          pageId,
          evidence: { url, value: `${title.length} characters: “${title}”`, expected: "15–60" },
        }),
      );
    if ((ctx.titleCounts.get(title.toLowerCase()) ?? 0) > 1) {
      const others = ctx.analyzable
        .filter((p) => p.id !== pageId && p.title?.trim().toLowerCase() === title.toLowerCase())
        .map((p) => p.final_url);
      out.push(
        finding("title-duplicate", { pageId, evidence: { url, value: title, items: others.slice(0, 10) } }),
      );
    }
  }

  const description = page.description?.trim();
  if (!description) out.push(finding("description-missing", { pageId, evidence: { url } }));
  else {
    if (description.length < 70 || description.length > 160) {
      out.push(
        finding("description-length", {
          pageId,
          evidence: { url, value: `${description.length} characters`, expected: "70–160" },
        }),
      );
    }
    if ((ctx.descriptionCounts.get(description.toLowerCase()) ?? 0) > 1) {
      out.push(
        finding("description-duplicate", { pageId, evidence: { url, value: description.slice(0, 200) } }),
      );
    }
  }

  if (page.h1_count === 0) out.push(finding("h1-missing", { pageId, evidence: { url } }));
  if (page.h1_count > 1)
    out.push(finding("h1-multiple", { pageId, evidence: { url, items: tech?.h1Texts ?? [] } }));
  const skips = headingSkips(page.headings ?? []);
  if (skips.length)
    out.push(finding("heading-skip", { pageId, evidence: { url, items: skips.slice(0, 10) } }));

  if (!page.canonical_url)
    out.push(finding("canonical-missing", { pageId, evidence: { url }, confidence: 0.8 }));
  else if (page.canonical_url !== page.normalized_url) {
    const target = ctx.resolve(page.canonical_url);
    const f = ctx.frontierByUrl.get(page.canonical_url);
    if (target && (target.status_code === null || target.status_code >= 400)) {
      out.push(
        finding("canonical-broken", {
          pageId,
          evidence: { url, value: page.canonical_url, expected: "a URL that returns 200" },
        }),
      );
    } else if (f?.resolved_url && f.resolved_url !== page.canonical_url) {
      out.push(
        finding("canonical-broken", {
          pageId,
          title: "Canonical target redirects",
          evidence: { url, value: `${page.canonical_url} → ${f.resolved_url}` },
        }),
      );
    } else {
      out.push(finding("canonical-elsewhere", { pageId, evidence: { url, value: page.canonical_url } }));
    }
  }

  if (isNoindex(page)) {
    const inSitemap = ctx.sitemapUrls.has(page.normalized_url);
    out.push(
      finding(inSitemap ? "noindex-in-sitemap" : "noindex", {
        pageId,
        evidence: { url, value: page.meta_robots ?? page.meta?.headers?.["x-robots-tag"] },
      }),
    );
  }

  if (!page.lang) out.push(finding("lang-missing", { pageId, evidence: { url, html: "<html>" } }));
  // Word counts of JavaScript pages that couldn't be rendered aren't reliable.
  const wordsReliable = !page.render_reason || page.rendered === 1;
  if (!isRoot && wordsReliable && (page.word_count ?? 0) < THIN_WORDS) {
    out.push(
      finding("thin-content", {
        pageId,
        evidence: {
          url,
          value: `${page.word_count ?? 0} words in the main content`,
          expected: `${THIN_WORDS}+`,
        },
        confidence: 0.7,
      }),
    );
  }
  if ((page.images_missing_alt ?? 0) > 0) {
    out.push(
      finding("image-alt-missing", {
        pageId,
        title: `${page.images_missing_alt} image${page.images_missing_alt === 1 ? "" : "s"} without alt`,
        evidence: { url, value: `${page.images_missing_alt} of ${page.image_count}` },
      }),
    );
  }

  const og = page.meta?.og ?? {};
  const missingOg = ["og:title", "og:image"].filter((k) => !og[k]);
  if (missingOg.length)
    out.push(finding("open-graph-missing", { pageId, evidence: { url, items: missingOg } }));
  if (!page.meta?.twitter?.["twitter:card"] && missingOg.length < 2)
    out.push(finding("twitter-card-missing", { pageId, evidence: { url } }));
  if ((page.structured_data_count ?? 0) === 0 && (isRoot || page.depth <= 1)) {
    out.push(finding("structured-data-missing", { pageId, evidence: { url }, confidence: 0.6 }));
  }
  if (tech?.genericAnchors?.length)
    out.push(
      finding("generic-anchor-text", { pageId, evidence: { url, items: [...new Set(tech.genericAnchors)] } }),
    );

  const contentLinks = (ctx.linksBySource.get(pageId) ?? []).filter(
    (l) => l.is_internal && l.link_type === "content",
  );
  if (contentLinks.length === 0 && (ctx.linksBySource.get(pageId) ?? []).length > 0) {
    out.push(finding("no-outgoing-links", { pageId, evidence: { url }, confidence: 0.7 }));
  }
  return out;
}

/** Heading level jumps such as H2 → H4. */
export function headingSkips(headings) {
  const skips = [];
  let prev = 0;
  for (const h of headings) {
    if (prev && h.level > prev + 1) skips.push(`H${prev} → H${h.level}: “${h.text.slice(0, 60)}”`);
    prev = h.level;
  }
  return skips;
}
