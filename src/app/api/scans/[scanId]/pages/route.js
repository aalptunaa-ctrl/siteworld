/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { getDb } from "@/server/db/index.js";
import { handle, ok } from "@/server/http/respond.js";
import { requireScan } from "@/server/services/scan-service.js";

/** GET /api/scans/:scanId/pages — crawled pages (summary columns). */
export const GET = handle(async (_request, { params }) => {
  const { scanId } = await params;
  requireScan(scanId);
  const rows = getDb()
    .prepare(
      `SELECT id, final_url AS url, status_code AS statusCode, title, depth, discovered_via AS via, is_html AS isHtml,
              rendered, word_count AS wordCount, internal_links AS internalLinks, response_ms AS responseMs, error, fetched_at AS fetchedAt
       FROM pages WHERE scan_id = ? ORDER BY depth, fetched_at`,
    )
    .all(scanId)
    .map((r) => ({ ...r, isHtml: Boolean(r.isHtml), rendered: Boolean(r.rendered) }));
  return ok(rows);
});
