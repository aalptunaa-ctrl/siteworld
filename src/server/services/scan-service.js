/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { websiteUrlSchema } from "@/features/scan/validate-url.js";
import { siteHost } from "@/features/world/graph/url.js";
import { AppError } from "@/lib/errors.js";

import { DEFAULT_LIMITS, MAX_LIMITS } from "../crawler/crawl.js";
import { getDb } from "../db/index.js";
import { serverEnv } from "../env.js";
import {
  activeScanForProject,
  addEvent,
  createScan,
  getScan,
  listScans,
  recordScanRequest,
  updateScan,
  upsertProject,
} from "../db/scan-repository.js";
import { assertAcceptingScans, assertWithinQuota, capLimits, recordScanStart } from "../demo/policy.js";
import { verifyTurnstile } from "../demo/turnstile.js";
import { completeJob, enqueueJob } from "../queue/job-queue.js";
import { ensureRunner } from "../queue/runner.js";
import { assertHostResolvesPublic, assertUrlAllowed, UnsafeUrlError } from "../security/ssrf.js";

import { buildScanSnapshot } from "./snapshot.js";

export const startScanInput = z.object({
  url: websiteUrlSchema,
  limits: z
    .object({
      maxPages: z.number().int().min(1).max(MAX_LIMITS.maxPages).optional(),
      maxDepth: z.number().int().min(0).max(MAX_LIMITS.maxDepth).optional(),
      maxDurationMs: z.number().int().min(10_000).max(MAX_LIMITS.maxDurationMs).optional(),
      concurrency: z.number().int().min(1).max(MAX_LIMITS.concurrency).optional(),
      maxRenders: z.number().int().min(0).max(MAX_LIMITS.maxRenders).optional(),
    })
    .strict()
    .optional(),
  /** Cloudflare Turnstile token (public demo only). */
  turnstileToken: z.string().max(2048).optional(),
});

/**
 * Validate, apply the demo rules, check the network target, create the scan
 * and queue its crawl. `ip` is the visitor's address (quota), never stored;
 * `visitor` (browser, language, approximate location) is kept with the scan
 * for the operator's stats page.
 */
export async function startScan(
  input,
  { db = getDb(), runner = ensureRunner, ip = "local", visitor = {}, verifyBot = verifyTurnstile } = {},
) {
  const { url, limits, turnstileToken } = startScanInput.parse(input);
  assertAcceptingScans(db);
  await verifyBot(turnstileToken, ip);
  assertWithinQuota(db, ip);
  try {
    const parsed = assertUrlAllowed(url);
    await assertHostResolvesPublic(parsed.hostname);
  } catch (error) {
    if (error instanceof UnsafeUrlError)
      throw new AppError(
        "unsafe_url",
        "That address points to a private or reserved network and can't be scanned.",
        { status: 422 },
      );
    throw new AppError("bad_request", "That domain could not be found. Check the address and try again.", {
      status: 422,
      cause: error,
    });
  }
  const host = siteHost(new URL(url).hostname);
  const project = upsertProject(db, { host, rootUrl: url });
  const running = activeScanForProject(db, project.id);
  if (running) {
    throw new AppError(
      "conflict",
      "A scan of this site is already running. Open it to follow its progress.",
      {
        status: 409,
        fields: { scanId: [running.id] },
      },
    );
  }
  const scan = createScan(db, {
    projectId: project.id,
    requestedUrl: url,
    limits: capLimits({ ...DEFAULT_LIMITS, ...limits }),
  });
  recordScanStart(db, ip);
  recordScanRequest(db, scan.id, visitor);
  enqueueJob(db, { type: "scan.crawl", payload: { scanId: scan.id }, dedupeKey: `scan:${scan.id}` });
  addEvent(db, scan.id, "scan.queued", { url });
  runner();
  return getScan(db, scan.id);
}

export function requireScan(id, { db = getDb() } = {}) {
  const scan = typeof id === "string" && /^scn_[\w-]{6,40}$/.test(id) ? getScan(db, id) : null;
  if (!scan) throw new AppError("not_found", "This scan doesn't exist.", { status: 404 });
  return scan;
}

/**
 * Where a queued scan stands in line: scans queued before it, jobs holding a
 * slot now and how many slots there are. The scan screen turns this into a wait estimate.
 */
export function queuePosition(db, scanId, env = serverEnv()) {
  const mine = db
    .prepare("SELECT rowid, created_at FROM jobs WHERE dedupe_key = ? AND status = 'queued'")
    .get(`scan:${scanId}`);
  if (!mine) return null;
  const ahead = db
    .prepare(
      `SELECT COUNT(*) AS n FROM jobs WHERE type = 'scan.crawl' AND status = 'queued'
         AND (created_at < ? OR (created_at = ? AND rowid < ?))`,
    )
    .get(mine.created_at, mine.created_at, mine.rowid).n;
  // Anything holding a slot counts (an analysis or screenshots too), except
  // building interiors, which mostly run in their own lane.
  const running = db
    .prepare("SELECT COUNT(*) AS n FROM jobs WHERE status = 'running' AND type <> 'page.content'")
    .get().n;
  return { ahead, running, slots: env.SITEWORLD_MAX_ACTIVE_SCANS };
}

/** A scan for the status endpoint; a queued one also says where it is in line. */
export function scanStatus(id, { db = getDb() } = {}) {
  const scan = requireScan(id, { db });
  return scan.status === "queued" ? { ...scan, queue: queuePosition(db, scan.id) } : scan;
}

export function cancelScan(id, { db = getDb() } = {}) {
  const scan = requireScan(id, { db });
  if (scan.status === "queued") {
    const job = db.prepare("SELECT id FROM jobs WHERE dedupe_key = ?").get(`scan:${id}`);
    if (job) completeJob(db, job.id, "cancelled");
    updateScan(db, id, { status: "cancelled", stage: "cancelled", completedAt: new Date().toISOString() });
    addEvent(db, id, "scan.cancelled", { ...scan.progress, reason: null });
  } else if (scan.status === "running") {
    updateScan(db, id, { cancelRequested: true });
    addEvent(db, id, "scan.cancelling", {});
  } else {
    throw new AppError("conflict", "This scan has already finished.", { status: 409 });
  }
  return getScan(db, id);
}

/** Continue a cancelled or failed scan from its saved frontier. */
export function resumeScan(id, { db = getDb(), runner = ensureRunner } = {}) {
  const scan = requireScan(id, { db });
  assertAcceptingScans(db);
  if (scan.status !== "cancelled" && scan.status !== "failed") {
    throw new AppError("conflict", "Only cancelled or failed scans can be resumed.", { status: 409 });
  }
  if (activeScanForProject(db, scan.projectId))
    throw new AppError("conflict", "Another scan of this site is running.", { status: 409 });
  db.prepare(
    "UPDATE frontier SET status = 'queued', reason = NULL WHERE scan_id = ? AND status = 'skipped' AND reason IN ('limit', 'cancelled', 'failed')",
  ).run(id);
  updateScan(db, id, {
    status: "queued",
    stage: "queued",
    cancelRequested: false,
    completedAt: null,
    error: null,
  });
  enqueueJob(db, { type: "scan.crawl", payload: { scanId: id }, dedupeKey: `scan:${id}` });
  addEvent(db, id, "scan.queued", { resumed: true });
  runner();
  return getScan(db, id);
}

export function getScanSnapshot(id, { db = getDb() } = {}) {
  requireScan(id, { db });
  const snapshot = buildScanSnapshot(db, id);
  if (!snapshot)
    throw new AppError("not_found", "No pages have been crawled for this scan yet.", { status: 404 });
  return snapshot;
}

/**
 * Recent scans. With `ids`, just those (the visitor's own, remembered by
 * their browser). In demo mode there is no public list: results are unlisted.
 */
export function recentScans({ db = getDb(), ids, demo = serverEnv().SITEWORLD_DEMO_MODE } = {}) {
  if (ids) {
    return ids
      .filter((id) => /^scn_[\w-]{6,40}$/.test(id))
      .slice(0, 20)
      .map((id) => getScan(db, id))
      .filter(Boolean)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return demo ? [] : listScans(db, { limit: 20 });
}
