/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { openAuditBrowser } from "../analysis/browser-audits.js";
import { captureThumbnails } from "../analysis/thumbnails.js";
import { defaultArtifactRoot, thumbnailArtifacts } from "../artifacts/store.js";
import { getDb, now } from "../db/index.js";
import { ROBOTS_TOKEN, serverEnv } from "../env.js";
import { enqueueJob } from "../queue/job-queue.js";
import { ensureRunner } from "../queue/runner.js";
import { publicInternetGuard } from "../security/ssrf.js";

import { requireScan } from "./scan-service.js";

/**
 * Billboard snapshots on demand. Analysis captures the most important pages;
 * the city asks for the rest as the camera gets near them, so every real page
 * can show its real look. Captures run as a background job (they drive a
 * browser); the result is an ordinary "thumbnail" artifact.
 */

const MAX_PER_REQUEST = 16;

/** @returns {{ ready: Record<string,string>, pending: string[], failed: string[] }} */
export function getThumbnails(scanId, { db = getDb() } = {}) {
  requireScan(scanId, { db });
  const ready = Object.fromEntries(thumbnailArtifacts(db, scanId));
  const pending = [];
  const failed = [];
  for (const r of db.prepare("SELECT page_id, status FROM page_thumbnails WHERE scan_id = ?").all(scanId)) {
    if (ready[r.page_id]) continue;
    (r.status === "failed" ? failed : pending).push(r.page_id);
  }
  return { ready, pending, failed };
}

const requestSchema = z.object({
  pageIds: z
    .array(z.string().regex(/^[\w-]{4,64}$/))
    .min(1)
    .max(64),
});

function setStatus(db, scanId, pageId, status, error = null) {
  db.prepare(
    `INSERT INTO page_thumbnails (scan_id, page_id, status, error, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (scan_id, page_id) DO UPDATE SET status = excluded.status, error = excluded.error,
       updated_at = excluded.updated_at`,
  ).run(scanId, pageId, status, error, now());
}

/**
 * Queue snapshots for pages that have none yet. Pages that aren't HTML, or
 * returned an error, are marked failed straight away — there's no page to show.
 */
export function requestThumbnails(scanId, body, { db = getDb(), start = ensureRunner } = {}) {
  const scan = requireScan(scanId, { db });
  const { pageIds } = requestSchema.parse(body);
  // While a scan is (re-)running, its artifacts are about to be replaced.
  if (scan.status === "queued" || scan.status === "running") return getThumbnails(scanId, { db });
  const ready = thumbnailArtifacts(db, scanId);
  const known = new Map(
    db
      .prepare("SELECT page_id, status FROM page_thumbnails WHERE scan_id = ?")
      .all(scanId)
      .map((r) => [r.page_id, r.status]),
  );
  const page = db.prepare("SELECT id, is_html, status_code FROM pages WHERE scan_id = ? AND id = ?");
  const queue = [];
  for (const id of new Set(pageIds)) {
    if (ready.has(id) || known.has(id)) continue;
    const p = page.get(scanId, id);
    if (!p) continue;
    if (!p.is_html || p.status_code === null || p.status_code >= 400) {
      setStatus(db, scanId, id, "failed", "Not an HTML page that loaded.");
      continue;
    }
    if (queue.length >= MAX_PER_REQUEST) break;
    queue.push(id);
  }
  if (queue.length) {
    for (const id of queue) setStatus(db, scanId, id, "queued");
    enqueueJob(db, { type: "page.thumbnails", payload: { scanId, pageIds: queue }, maxAttempts: 1 });
    start();
  }
  return getThumbnails(scanId, { db });
}

/** Job body (queue runner). */
export async function runThumbnailJob(db, { scanId, pageIds }, deps = {}) {
  const pages = pageIds
    .map((id) => db.prepare("SELECT id, final_url FROM pages WHERE scan_id = ? AND id = ?").get(scanId, id))
    .filter(Boolean);
  for (const p of pages) setStatus(db, scanId, p.id, "running");
  const env = serverEnv();
  const session = await openAuditBrowser({
    channel: deps.browserChannel ?? env.SITEWORLD_BROWSER_CHANNEL,
    userAgent: deps.userAgent ?? `${ROBOTS_TOKEN}/0.2`,
    guard: deps.guard ?? publicInternetGuard,
  });
  if (!session.browser) {
    for (const p of pages) setStatus(db, scanId, p.id, "failed", session.reason);
    return;
  }
  try {
    await captureThumbnails(db, deps.artifactRoot ?? defaultArtifactRoot(), scanId, session, pages, {
      onDone: (page, error) => {
        if (error) setStatus(db, scanId, page.id, "failed", error);
        else db.prepare("DELETE FROM page_thumbnails WHERE scan_id = ? AND page_id = ?").run(scanId, page.id);
      },
    });
  } finally {
    await session.browser.close().catch(() => {});
  }
}
