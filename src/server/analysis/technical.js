/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { finding } from "./catalog.js";

const SLOW_TTFB_MS = 800;
const VERY_SLOW_TTFB_MS = 1800;
const LARGE_HTML_BYTES = 500 * 1024;
const LARGE_DOM = 1500;
const VERY_LARGE_DOM = 3000;
const DEEP = 4;

/** Technical findings for one crawled page. */
export function technicalPageFindings(page, ctx) {
  const out = [];
  const pageId = page.id;
  const url = page.final_url;
  const status = page.status_code;

  if (status === null) {
    out.push(finding("fetch-failed", { pageId, evidence: { url, value: page.error } }));
    return out;
  }
  if (status >= 500)
    out.push(finding("http-server-error", { pageId, evidence: { url, value: `HTTP ${status}` } }));
  else if (status >= 400)
    out.push(finding("http-client-error", { pageId, evidence: { url, value: `HTTP ${status}` } }));

  const chain = page.redirect_chain;
  if (chain && chain.length > 2) {
    out.push(
      finding("redirect-chain", {
        pageId,
        evidence: { url, items: chain.map((h) => `${h.status} ${h.url}`) },
      }),
    );
  }
  if (status >= 400 || !page.is_html) return out;

  const tech = page.meta?.tech;
  const headers = page.meta?.headers ?? {};

  if (page.ttfb_ms !== null && page.ttfb_ms > SLOW_TTFB_MS) {
    out.push(
      finding("slow-response", {
        pageId,
        severity: page.ttfb_ms > VERY_SLOW_TTFB_MS ? "serious" : "moderate",
        evidence: { url, value: `${page.ttfb_ms} ms to first byte`, expected: `under ${SLOW_TTFB_MS} ms` },
        confidence: 0.7,
        source: "measured",
        description:
          "Time to first byte was high when the crawler fetched this page (one sample, from the scanning server's location).",
      }),
    );
  }
  if (page.truncated) out.push(finding("truncated-response", { pageId, evidence: { url } }));
  if (page.render_reason) {
    out.push(finding("needs-javascript", { pageId, evidence: { url, value: page.render_reason } }));
  }

  // Inbound links from other crawled pages; found only through the sitemap.
  const inbound = ctx.inboundFrom.get(pageId)?.size ?? 0;
  if (inbound === 0 && page.normalized_url !== ctx.rootUrl) {
    out.push(
      finding("orphan-page", { pageId, evidence: { url, value: `found via ${page.discovered_via}` } }),
    );
  }
  if (page.depth !== null && page.depth > DEEP && page.discovered_via === "link") {
    out.push(
      finding("deep-page", { pageId, evidence: { url, value: `${page.depth} clicks from the homepage` } }),
    );
  }

  if (ctx.hashCounts.get(page.content_hash) > 1) {
    const others = ctx.analyzable
      .filter((p) => p.content_hash === page.content_hash && p.id !== pageId)
      .map((p) => p.final_url);
    out.push(
      finding("duplicate-content", {
        pageId,
        evidence: { url, items: others.slice(0, 10) },
        confidence: 0.9,
      }),
    );
  }

  // Links on this page to broken or redirecting internal URLs.
  const broken = new Set();
  const redirecting = new Set();
  for (const l of ctx.linksBySource.get(pageId) ?? []) {
    if (!l.is_internal) continue;
    const f = ctx.frontierByUrl.get(l.target_normalized);
    const target = ctx.resolve(l.target_normalized);
    if (target && (target.status_code === null || target.status_code >= 400)) broken.add(l.target_url);
    else if (f?.resolved_url && f.resolved_url !== l.target_normalized && target)
      redirecting.add(l.target_url);
  }
  if (broken.size)
    out.push(
      finding("broken-internal-link", {
        pageId,
        title: `${broken.size} broken internal link${broken.size === 1 ? "" : "s"}`,
        evidence: { url, items: [...broken].slice(0, 20) },
      }),
    );
  if (redirecting.size)
    out.push(
      finding("link-to-redirect", { pageId, evidence: { url, items: [...redirecting].slice(0, 20) } }),
    );

  if (!page.content_encoding && (page.bytes ?? 0) > 10_000) {
    out.push(
      finding("no-compression", {
        pageId,
        source: "measured",
        evidence: { url, value: `${Math.round(page.bytes / 1024)} KB sent uncompressed` },
      }),
    );
  }

  const path = new URL(url).pathname + new URL(url).search;
  const params = [...new URL(url).searchParams.keys()].length;
  if (
    path.length > 115 ||
    /[A-Z]/.test(new URL(url).pathname) ||
    /_/.test(new URL(url).pathname) ||
    params > 2
  ) {
    out.push(
      finding("url-hygiene", { pageId, evidence: { url, value: path.slice(0, 200) }, confidence: 0.8 }),
    );
  }

  if (!tech) return out; // pages crawled before technical extraction existed
  if (tech.htmlBytes > LARGE_HTML_BYTES)
    out.push(
      finding("large-html", {
        pageId,
        evidence: { url, value: `${Math.round(tech.htmlBytes / 1024)} KB of HTML` },
      }),
    );
  if (tech.domElements > LARGE_DOM) {
    out.push(
      finding("large-dom", {
        pageId,
        severity: tech.domElements > VERY_LARGE_DOM ? "serious" : "moderate",
        evidence: { url, value: `${tech.domElements} elements`, expected: `under ${LARGE_DOM}` },
      }),
    );
  }
  if (!tech.doctype) out.push(finding("missing-doctype", { pageId, evidence: { url } }));
  if (!tech.charset && !/charset=/i.test(headers["content-type"] ?? ""))
    out.push(finding("missing-charset", { pageId, evidence: { url } }));
  if (!tech.viewport) out.push(finding("missing-viewport", { pageId, evidence: { url } }));
  if (tech.mixedContent.length) {
    out.push(
      finding("mixed-content", {
        pageId,
        evidence: { url, items: tech.mixedContent.map((m) => `<${m.tag}> ${m.url}`) },
      }),
    );
  }
  if (tech.metaRefresh)
    out.push(
      finding("meta-refresh", {
        pageId,
        evidence: { url, html: `<meta http-equiv="refresh" content="${tech.metaRefresh}">` },
      }),
    );
  return out;
}

/** Site-level technical findings (robots.txt, sitemaps, coverage). */
export function technicalSiteFindings(ctx) {
  const out = [];
  const robots = ctx.scan.robots;
  if (robots?.state === "missing")
    out.push(
      finding("robots-txt-missing", { evidence: { url: robots.url, value: `HTTP ${robots.status}` } }),
    );
  if (robots?.state === "unreachable")
    out.push(
      finding("robots-txt-unreachable", {
        evidence: { url: robots.url, value: robots.error ?? `HTTP ${robots.status}` },
      }),
    );

  const sitemaps = ctx.scan.sitemaps;
  if (sitemaps && !(sitemaps.files ?? []).some((f) => f.status === 200)) {
    out.push(
      finding("sitemap-missing", {
        evidence: { items: (sitemaps.files ?? []).map((f) => `${f.status ?? "error"} ${f.url}`) },
      }),
    );
  }

  if (ctx.sitemapUrls.size) {
    const bad = [];
    for (const u of ctx.sitemapUrls) {
      const f = ctx.frontierByUrl.get(u);
      const page = ctx.byNormalized.get(u);
      if (page && (page.status_code === null || page.status_code >= 400))
        bad.push(`${page.status_code ?? "failed"} ${u}`);
      else if (f?.resolved_url && f.resolved_url !== u) bad.push(`redirects ${u}`);
    }
    if (bad.length)
      out.push(
        finding("sitemap-error-urls", {
          title: `${bad.length} sitemap URL${bad.length === 1 ? "" : "s"} broken or redirecting`,
          evidence: { items: bad.slice(0, 30) },
        }),
      );

    const missing = ctx.analyzable
      .filter((p) => !ctx.sitemapUrls.has(p.normalized_url) && !isNoindex(p))
      .map((p) => p.final_url);
    if (missing.length) {
      out.push(
        finding("not-in-sitemap", {
          title: `${missing.length} indexable page${missing.length === 1 ? "" : "s"} missing from the sitemap`,
          evidence: { items: missing.slice(0, 30) },
          confidence: 0.8,
        }),
      );
    }
  }
  return out;
}

export function isNoindex(page) {
  const meta = page.meta_robots ?? "";
  const header = page.meta?.headers?.["x-robots-tag"] ?? "";
  return /\bnoindex\b|\bnone\b/i.test(`${meta} ${header}`);
}
