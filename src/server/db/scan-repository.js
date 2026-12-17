/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { randomBytes } from "node:crypto";

import { now, transaction } from "./index.js";

/**
 * All SQL for projects, scans, pages, links, frontier and scan events.
 * Every function takes the database handle first so tests can pass an
 * in-memory one.
 */

export const newId = (prefix) => `${prefix}_${randomBytes(9).toString("base64url")}`;
const json = (v) => (v === undefined || v === null ? null : JSON.stringify(v));
const parse = (v) => (v ? JSON.parse(v) : null);

// ── Projects ─────────────────────────────────────────────────────────────
export function upsertProject(db, { host, rootUrl }) {
  const existing = db.prepare("SELECT * FROM projects WHERE host = ?").get(host);
  if (existing) return existing;
  const row = { id: newId("prj"), name: host, root_url: rootUrl, host, created_at: now(), updated_at: now() };
  db.prepare(
    "INSERT INTO projects (id, name, root_url, host, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(row.id, row.name, row.root_url, row.host, row.created_at, row.updated_at);
  return row;
}

// ── Scans ────────────────────────────────────────────────────────────────
export function createScan(db, { projectId, requestedUrl, limits }) {
  const id = newId("scn");
  const at = now();
  db.prepare(
    `INSERT INTO scans (id, project_id, status, stage, requested_url, limits_json, created_at, updated_at)
     VALUES (?, ?, 'queued', 'queued', ?, ?, ?, ?)`,
  ).run(id, projectId, requestedUrl, JSON.stringify(limits), at, at);
  return getScan(db, id);
}

/**
 * Notes who started a scan, for the operator's stats page: browser, language,
 * approximate location and the page it came from (see http/request-info.js),
 * never the address. Kept in its own table so it never reaches the public
 * scan API; deleted with the scan.
 */
export function recordScanRequest(db, scanId, info = {}) {
  const str = (v, max) => (typeof v === "string" && v ? v.slice(0, max) : null);
  db.prepare(
    `INSERT OR IGNORE INTO scan_requests
       (scan_id, user_agent, country, region, city, timezone, language, referrer, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    scanId,
    str(info.userAgent, 512),
    str(info.country, 2),
    str(info.region, 120),
    str(info.city, 120),
    str(info.timezone, 64),
    str(info.language, 35),
    str(info.referrer, 300),
    now(),
  );
}

export function getScan(db, id) {
  const row = db
    .prepare("SELECT s.*, p.host FROM scans s JOIN projects p ON p.id = s.project_id WHERE s.id = ?")
    .get(id);
  return row ? toScan(row) : null;
}

export function listScans(db, { limit = 20 } = {}) {
  return db
    .prepare(
      "SELECT s.*, p.host FROM scans s JOIN projects p ON p.id = s.project_id ORDER BY s.created_at DESC LIMIT ?",
    )
    .all(limit)
    .map(toScan);
}

export function activeScanForProject(db, projectId) {
  const row = db
    .prepare(
      "SELECT s.*, p.host FROM scans s JOIN projects p ON p.id = s.project_id WHERE s.project_id = ? AND s.status IN ('queued', 'running') LIMIT 1",
    )
    .get(projectId);
  return row ? toScan(row) : null;
}

const SCAN_FIELDS = {
  status: "status",
  stage: "stage",
  rootUrl: "root_url",
  currentUrl: "current_url",
  error: "error",
  cancelRequested: "cancel_requested",
  startedAt: "started_at",
  completedAt: "completed_at",
  robots: "robots_json",
  sitemaps: "sitemaps_json",
};

export function updateScan(db, id, patch) {
  const sets = [];
  const values = [];
  for (const [key, value] of Object.entries(patch)) {
    const column = SCAN_FIELDS[key];
    if (!column) throw new Error(`Unknown scan field ${key}`);
    sets.push(`${column} = ?`);
    values.push(column.endsWith("_json") ? json(value) : typeof value === "boolean" ? Number(value) : value);
  }
  sets.push("updated_at = ?");
  values.push(now(), id);
  db.prepare(`UPDATE scans SET ${sets.join(", ")} WHERE id = ?`).run(...values);
}

/** Recompute counters from the frontier and pages — never drift from the data. */
export function refreshCounters(db, scanId) {
  const f = db
    .prepare(
      `SELECT COUNT(*) AS discovered,
              SUM(status = 'done') AS done, SUM(status = 'failed') AS failed, SUM(status = 'skipped') AS skipped
       FROM frontier WHERE scan_id = ?`,
    )
    .get(scanId);
  const rendered = db
    .prepare("SELECT COUNT(*) AS n FROM pages WHERE scan_id = ? AND rendered = 1")
    .get(scanId).n;
  db.prepare(
    "UPDATE scans SET discovered = ?, crawled = ?, failed = ?, skipped = ?, rendered = ?, updated_at = ? WHERE id = ?",
  ).run(f.discovered ?? 0, f.done ?? 0, f.failed ?? 0, f.skipped ?? 0, rendered, now(), scanId);
}

function toScan(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    host: row.host,
    status: row.status,
    stage: row.stage,
    requestedUrl: row.requested_url,
    rootUrl: row.root_url,
    limits: parse(row.limits_json),
    progress: {
      discoveredPages: row.discovered,
      processedPages: row.crawled,
      failedPages: row.failed,
      skippedPages: row.skipped,
      renderedPages: row.rendered,
      currentUrl: row.current_url,
    },
    robots: parse(row.robots_json),
    sitemaps: parse(row.sitemaps_json),
    error: row.error,
    cancelRequested: Boolean(row.cancel_requested),
    createdAt: row.created_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
    source: "scan",
  };
}

// ── Frontier ─────────────────────────────────────────────────────────────
/** Add a URL if it's new for this scan. Returns true when it was added. */
export function enqueueUrl(db, scanId, { normalizedUrl, url, depth, via }) {
  const result = db
    .prepare(
      "INSERT OR IGNORE INTO frontier (scan_id, normalized_url, url, depth, via, status) VALUES (?, ?, ?, ?, ?, 'queued')",
    )
    .run(scanId, normalizedUrl, url, depth, via);
  return result.changes > 0;
}

export function nextQueued(db, scanId, limit) {
  return db
    .prepare("SELECT * FROM frontier WHERE scan_id = ? AND status = 'queued' ORDER BY depth, seq LIMIT ?")
    .all(scanId, limit);
}

export function markFrontier(db, scanId, normalizedUrl, status, { reason = null, resolvedUrl = null } = {}) {
  db.prepare(
    "UPDATE frontier SET status = ?, reason = ?, resolved_url = COALESCE(?, resolved_url) WHERE scan_id = ? AND normalized_url = ?",
  ).run(status, reason, resolvedUrl, scanId, normalizedUrl);
}

export function frontierCount(db, scanId) {
  return db.prepare("SELECT COUNT(*) AS n FROM frontier WHERE scan_id = ?").get(scanId).n;
}

export function countQueryVariants(db, scanId, prefix) {
  return db
    .prepare("SELECT COUNT(*) AS n FROM frontier WHERE scan_id = ? AND normalized_url LIKE ? ESCAPE '\\'")
    .get(scanId, `${prefix.replace(/[\\%_]/g, "\\$&")}?%`).n;
}

export function frontierRows(db, scanId) {
  return db.prepare("SELECT * FROM frontier WHERE scan_id = ? ORDER BY seq").all(scanId);
}

// ── Pages and links ──────────────────────────────────────────────────────
export function pageByNormalized(db, scanId, normalizedUrl) {
  return (
    db.prepare("SELECT id FROM pages WHERE scan_id = ? AND normalized_url = ?").get(scanId, normalizedUrl) ??
    null
  );
}

export function insertPage(db, scanId, page, links = []) {
  return transaction(db, () => {
    const id = newId("pg");
    db.prepare(
      `INSERT INTO pages (id, scan_id, url, normalized_url, final_url, status_code, content_type, content_encoding,
        redirect_chain_json, depth, discovered_via, is_html, rendered, render_reason, title, description, canonical_url,
        lang, meta_robots, word_count, heading_count, h1_count, image_count, images_missing_alt, internal_links,
        external_links, structured_data_count, response_ms, ttfb_ms, bytes, truncated, content_hash, headings_json,
        sections_json, meta_json, error, fetched_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      scanId,
      page.url,
      page.normalizedUrl,
      page.finalUrl,
      page.statusCode ?? null,
      page.contentType ?? null,
      page.contentEncoding ?? null,
      json(page.redirectChain),
      page.depth ?? null,
      page.via,
      Number(page.isHtml ?? false),
      Number(page.rendered ?? false),
      page.renderReason ?? null,
      page.title ?? null,
      page.description ?? null,
      page.canonical ?? null,
      page.lang ?? null,
      page.metaRobots ?? null,
      page.wordCount ?? null,
      page.headingCount ?? null,
      page.h1Count ?? null,
      page.imageCount ?? null,
      page.imagesMissingAlt ?? null,
      page.internalLinks ?? null,
      page.externalLinks ?? null,
      page.structuredDataCount ?? null,
      page.responseMs ?? null,
      page.ttfbMs ?? null,
      page.bytes ?? null,
      Number(page.truncated ?? false),
      page.contentHash ?? null,
      json(page.headings),
      json(page.sections),
      json(page.meta),
      page.error ?? null,
      now(),
    );
    const insert = db.prepare(
      `INSERT INTO links (scan_id, source_page_id, ordinal, target_url, target_normalized, is_internal, anchor, rel, link_type, nofollow)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    links.forEach((l, i) =>
      insert.run(
        scanId,
        id,
        i,
        l.href,
        l.normalized,
        Number(l.internal),
        l.anchor,
        l.rel,
        l.linkType,
        Number(l.nofollow),
      ),
    );
    return id;
  });
}

export function listPages(db, scanId) {
  return db
    .prepare("SELECT * FROM pages WHERE scan_id = ? ORDER BY fetched_at")
    .all(scanId)
    .map((r) => ({
      ...r,
      redirect_chain: parse(r.redirect_chain_json),
      headings: parse(r.headings_json),
      sections: parse(r.sections_json),
      meta: parse(r.meta_json),
    }));
}

export function listLinks(db, scanId) {
  return db.prepare("SELECT * FROM links WHERE scan_id = ? ORDER BY source_page_id, ordinal").all(scanId);
}

// ── Events ───────────────────────────────────────────────────────────────
export function addEvent(db, scanId, type, payload = {}) {
  const at = now();
  const next = db
    .prepare("SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM scan_events WHERE scan_id = ?")
    .get(scanId).seq;
  db.prepare("INSERT INTO scan_events (scan_id, seq, type, payload_json, at) VALUES (?, ?, ?, ?, ?)").run(
    scanId,
    next,
    type,
    JSON.stringify(payload),
    at,
  );
  return { scanId, seq: next, type, at, payload };
}

export function eventsAfter(db, scanId, afterSeq, limit = 500) {
  return db
    .prepare("SELECT * FROM scan_events WHERE scan_id = ? AND seq > ? ORDER BY seq LIMIT ?")
    .all(scanId, afterSeq, limit)
    .map((r) => ({
      scanId: r.scan_id,
      seq: r.seq,
      type: r.type,
      at: r.at,
      payload: JSON.parse(r.payload_json),
    }));
}
