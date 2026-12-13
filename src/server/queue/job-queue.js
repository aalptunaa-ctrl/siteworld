/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { newId } from "../db/scan-repository.js";
import { now } from "../db/index.js";

/**
 * Persistent job queue on the application database. In-process for now (one
 * runner per server); the interface — enqueue / claim / complete / fail —
 * maps one-to-one onto BullMQ when Redis is introduced.
 */

export function enqueueJob(db, { type, payload, dedupeKey = null, maxAttempts = 3 }) {
  const at = now();
  const id = newId("job");
  // A finished job with the same key is retired so the key can be reused (resume).
  if (dedupeKey) {
    const existing = db.prepare("SELECT * FROM jobs WHERE dedupe_key = ?").get(dedupeKey);
    if (existing && (existing.status === "queued" || existing.status === "running"))
      return { id: existing.id, deduplicated: true };
    if (existing) db.prepare("UPDATE jobs SET dedupe_key = NULL WHERE id = ?").run(existing.id);
  }
  db.prepare(
    `INSERT INTO jobs (id, type, payload_json, status, attempts, max_attempts, run_after, dedupe_key, created_at, updated_at)
     VALUES (?, ?, ?, 'queued', 0, ?, ?, ?, ?, ?)`,
  ).run(id, type, JSON.stringify(payload), maxAttempts, at, dedupeKey, at, at);
  return { id, deduplicated: false };
}

/**
 * Which job runs first when several are due. A visitor stands waiting on the
 * first ones: a building's interior, then the analysis that finishes a scan,
 * then a new scan. Billboard screenshots are decoration and go last.
 */
export const JOB_PRIORITY = Object.freeze({
  "page.content": 0,
  "scan.analyze": 1,
  "scan.crawl": 2,
  "page.thumbnails": 3,
});

const priorityOrder = `CASE type ${Object.entries(JOB_PRIORITY)
  .map(([type, rank]) => `WHEN '${type}' THEN ${rank}`)
  .join(" ")} ELSE 9 END`;

/** Atomically take the next due job of the given types: highest priority, then oldest. */
export function claimJob(db, types) {
  const placeholders = types.map(() => "?").join(", ");
  const row = db
    .prepare(
      `UPDATE jobs SET status = 'running', attempts = attempts + 1, updated_at = ?
       WHERE id = (SELECT id FROM jobs WHERE status = 'queued' AND run_after <= ? AND type IN (${placeholders})
                   ORDER BY ${priorityOrder}, created_at, rowid LIMIT 1)
       RETURNING *`,
    )
    .get(now(), now(), ...types);
  return row ? { ...row, payload: JSON.parse(row.payload_json) } : null;
}

export function completeJob(db, id, status = "done") {
  db.prepare("UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?").run(status, now(), id);
}

/** Retry with exponential backoff, or give up after max attempts. */
export function failJob(db, job, error) {
  const retry = job.attempts < job.max_attempts;
  const runAfter = new Date(Date.now() + 2 ** job.attempts * 2000).toISOString();
  db.prepare("UPDATE jobs SET status = ?, last_error = ?, run_after = ?, updated_at = ? WHERE id = ?").run(
    retry ? "queued" : "failed",
    String(error?.message ?? error).slice(0, 2000),
    runAfter,
    now(),
    job.id,
  );
  return retry;
}

/** After a restart nothing is really running: put interrupted jobs back in line. */
export function requeueInterrupted(db) {
  return db.prepare("UPDATE jobs SET status = 'queued', updated_at = ? WHERE status = 'running'").run(now())
    .changes;
}

export function runningCount(db, type) {
  return db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE status = 'running' AND type = ?").get(type).n;
}
