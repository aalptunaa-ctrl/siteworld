/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import zlib from "node:zlib";

import * as cheerio from "cheerio";

/**
 * Parse a sitemap or sitemap index (XML, optionally gzipped). Returns page
 * URLs and nested sitemap URLs; the crawler fetches nested ones within limits.
 */
export function parseSitemap(buffer) {
  let xml = buffer;
  if (buffer.length > 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) {
    xml = zlib.gunzipSync(buffer, { maxOutputLength: 50 * 1024 * 1024 });
  }
  const $ = cheerio.load(xml.toString("utf8"), { xml: true });
  const text = (el) => $(el).text().trim();
  const sitemaps = $("sitemapindex > sitemap > loc")
    .map((_, el) => text(el))
    .get()
    .filter(Boolean);
  const urls = $("urlset > url")
    .map((_, el) => ({
      loc: text($(el).find("loc").first()),
      lastmod: text($(el).find("lastmod").first()) || null,
    }))
    .get()
    .filter((u) => u.loc);
  return { sitemaps, urls };
}
