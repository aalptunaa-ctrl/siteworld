/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { frontierRows, getScan, listLinks, listPages } from "../db/scan-repository.js";

/**
 * Everything the rule analyzers need about one scan, loaded once.
 * Pages are the crawler's rows; HTML documents with a 2xx/3xx status are
 * "analyzable" (they have extracted metadata).
 */
export function loadAnalysisContext(db, scanId) {
  const scan = getScan(db, scanId);
  const pages = listPages(db, scanId);
  const links = listLinks(db, scanId);
  const frontier = frontierRows(db, scanId);
  const sitemapRows = db.prepare("SELECT normalized_url FROM sitemap_urls WHERE scan_id = ?").all(scanId);

  const byNormalized = new Map(pages.map((p) => [p.normalized_url, p]));
  const frontierByUrl = new Map(frontier.map((f) => [f.normalized_url, f]));
  const analyzable = pages.filter((p) => p.is_html && p.status_code !== null && p.status_code < 400);

  /** Resolve a link target to the page it ends at (following recorded redirects). */
  const resolve = (normalized) => {
    if (!normalized) return null;
    if (byNormalized.has(normalized)) return byNormalized.get(normalized);
    const f = frontierByUrl.get(normalized);
    return f?.resolved_url ? (byNormalized.get(f.resolved_url) ?? null) : null;
  };

  const linksBySource = new Map();
  const inboundFrom = new Map();
  for (const l of links) {
    if (!linksBySource.has(l.source_page_id)) linksBySource.set(l.source_page_id, []);
    linksBySource.get(l.source_page_id).push(l);
    if (!l.is_internal) continue;
    const target = resolve(l.target_normalized);
    if (target && target.id !== l.source_page_id) {
      if (!inboundFrom.has(target.id)) inboundFrom.set(target.id, new Set());
      inboundFrom.get(target.id).add(l.source_page_id);
    }
  }

  const count = (values) => {
    const m = new Map();
    for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
    return m;
  };

  return {
    scan,
    pages,
    analyzable,
    links,
    linksBySource,
    inboundFrom,
    frontier,
    frontierByUrl,
    byNormalized,
    resolve,
    sitemapUrls: new Set(sitemapRows.map((r) => r.normalized_url)),
    sitemapRead: Boolean(scan.sitemaps),
    titleCounts: count(analyzable.map((p) => p.title?.trim().toLowerCase())),
    descriptionCounts: count(analyzable.map((p) => p.description?.trim().toLowerCase())),
    hashCounts: count(analyzable.filter((p) => (p.word_count ?? 0) > 30).map((p) => p.content_hash)),
    rootUrl: scan.rootUrl,
  };
}
