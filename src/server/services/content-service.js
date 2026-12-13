/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { AppError } from "@/lib/errors.js";

import { openAuditBrowser } from "../analysis/browser-audits.js";
import { defaultArtifactRoot } from "../artifacts/store.js";
import { listFindings } from "../db/analysis-repository.js";
import { getDb, now } from "../db/index.js";
import { ROBOTS_TOKEN, serverEnv } from "../env.js";
import { enqueueJob } from "../queue/job-queue.js";
import { ensureRunner } from "../queue/runner.js";
import { CONTENT_MODEL_VERSION, extractPageContent, mediaUrls } from "../content/extract-content.js";
import { safeFetch } from "../security/safe-fetch.js";
import { publicInternetGuard } from "../security/ssrf.js";

import { requireScan } from "./scan-service.js";

/**
 * Page content for the building interiors. Extraction is on demand — only
 * when someone opens a building — and runs as a background job, because it
 * drives a browser. Results are cached per scan and page.
 */

function requirePage(db, scanId, pageId) {
  if (typeof pageId !== "string" || !/^[\w-]{4,64}$/.test(pageId))
    throw new AppError("not_found", "This page doesn't exist.", { status: 404 });
  const page = db
    .prepare("SELECT id, final_url, is_html, status_code FROM pages WHERE scan_id = ? AND id = ?")
    .get(scanId, pageId);
  if (!page) throw new AppError("not_found", "This page doesn't exist.", { status: 404 });
  return page;
}

const row = (db, scanId, pageId) =>
  db.prepare("SELECT * FROM page_contents WHERE scan_id = ? AND page_id = ?").get(scanId, pageId);

function write(db, scanId, pageId, patch) {
  db.prepare(
    `INSERT INTO page_contents (scan_id, page_id, status, version, model_json, error, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (scan_id, page_id) DO UPDATE SET status = excluded.status, version = excluded.version,
       model_json = excluded.model_json, error = excluded.error, updated_at = excluded.updated_at`,
  ).run(
    scanId,
    pageId,
    patch.status,
    CONTENT_MODEL_VERSION,
    patch.model ? JSON.stringify(patch.model) : null,
    patch.error ?? null,
    now(),
  );
}

/** @returns {{ status: "missing" | "queued" | "running" | "ready" | "failed", model?: object, error?: string }} */
export function getPageContent(scanId, pageId, { db = getDb() } = {}) {
  requireScan(scanId, { db });
  const page = requirePage(db, scanId, pageId);
  const r = row(db, scanId, pageId);
  if (!r || r.version !== CONTENT_MODEL_VERSION) return { status: "missing", url: page.final_url };
  return {
    status: r.status,
    url: page.final_url,
    model: r.model_json ? JSON.parse(r.model_json) : null,
    error: r.error,
    updatedAt: r.updated_at,
  };
}

/** Queue an extraction (or a retry). Pages that aren't HTML or returned errors have nothing to show. */
export function requestPageContent(scanId, pageId, { db = getDb(), retry = false } = {}) {
  requireScan(scanId, { db });
  const page = requirePage(db, scanId, pageId);
  if (!page.is_html || page.status_code === null || page.status_code >= 400) {
    write(db, scanId, pageId, {
      status: "failed",
      error:
        page.status_code >= 400
          ? `The page returned HTTP ${page.status_code}, so there is no content to show.`
          : "This URL is not an HTML page.",
    });
    return getPageContent(scanId, pageId, { db });
  }
  const current = row(db, scanId, pageId);
  if (current && current.version === CONTENT_MODEL_VERSION && !retry && current.status !== "failed")
    return getPageContent(scanId, pageId, { db });
  write(db, scanId, pageId, { status: "queued" });
  enqueueJob(db, { type: "page.content", payload: { scanId, pageId }, dedupeKey: null, maxAttempts: 1 });
  ensureRunner();
  return getPageContent(scanId, pageId, { db });
}

/** Job body (queue runner). */
export async function runContentJob(db, { scanId, pageId }, deps = {}) {
  const page = requirePage(db, scanId, pageId);
  write(db, scanId, pageId, { status: "running" });
  const env = serverEnv();
  const session = await openAuditBrowser({
    channel: deps.browserChannel ?? env.SITEWORLD_BROWSER_CHANNEL,
    userAgent: deps.userAgent ?? `${ROBOTS_TOKEN}/0.2`,
    guard: deps.guard ?? publicInternetGuard,
  });
  if (!session.browser) {
    write(db, scanId, pageId, { status: "failed", error: session.reason });
    return;
  }
  try {
    // Findings that name an element: resolve them in the rendered DOM.
    const targets = listFindings(db, scanId, { pageId })
      .map((f) => ({ id: f.id, selector: f.evidence?.nodes?.[0]?.target ?? null }))
      .filter((t) => t.selector)
      .slice(0, 300);
    const model = await extractPageContent(session, page.final_url, {
      targets,
      db,
      scanId,
      pageId,
      artifactRoot: deps.artifactRoot ?? defaultArtifactRoot(),
    });
    write(db, scanId, pageId, { status: "ready", model });
  } catch (error) {
    write(db, scanId, pageId, {
      status: "failed",
      error: `Content extraction failed: ${String(error.message).split("\n")[0]}`,
    });
  } finally {
    await session.browser.close().catch(() => {});
  }
}

const mediaQuery = z.object({ u: z.string().url().max(2048) });

/**
 * Same-origin copy of an image the page shows, so WebGL can use it as a
 * texture (cross-origin images can't be read without CORS). Only URLs that
 * appear in this page's content model are served — this is not an open
 * proxy — and the fetch goes through the SSRF guard.
 */
export async function fetchPageMedia(scanId, pageId, query, { db = getDb() } = {}) {
  requireScan(scanId, { db });
  requirePage(db, scanId, pageId);
  const { u } = mediaQuery.parse(query);
  const r = row(db, scanId, pageId);
  const model = r?.model_json ? JSON.parse(r.model_json) : null;
  if (!model || !mediaUrls(model).has(u))
    throw new AppError("not_found", "This file isn't part of the page.", { status: 404 });
  const res = await safeFetch(u, {
    guard: publicInternetGuard,
    userAgent: `${ROBOTS_TOKEN}/0.2`,
    accept: "image/avif,image/webp,image/*;q=0.8",
    maxBytes: 6 * 1024 * 1024,
    timeoutMs: 12_000,
  });
  const type = (res.headers["content-type"] ?? "").split(";")[0].trim();
  if (res.status >= 400 || !/^image\/(png|jpe?g|gif|webp|avif|svg\+xml)$/.test(type) || res.truncated)
    throw new AppError("not_found", "The image couldn't be loaded.", { status: 404 });
  return { body: res.body, type };
}
