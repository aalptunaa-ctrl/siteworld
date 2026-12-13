/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createHash } from "node:crypto";

import { now, transaction } from "./index.js";
import { newId } from "./scan-repository.js";

/** Findings and metrics of a scan. Re-running analysis replaces them. */

export function clearAnalysis(db, scanId) {
  db.prepare("DELETE FROM findings WHERE scan_id = ?").run(scanId);
  db.prepare("DELETE FROM metrics WHERE scan_id = ?").run(scanId);
}

export function fingerprintOf(f, pageUrl) {
  const selector = f.evidence?.items?.[0] && f.category === "accessibility" ? f.evidence.items[0] : "";
  return createHash("sha1")
    .update(`${f.ruleId}|${pageUrl ?? ""}|${selector}`)
    .digest("hex")
    .slice(0, 20);
}

export function insertFindings(db, scanId, findings, urlOf = () => null) {
  if (findings.length === 0) return;
  const stmt = db.prepare(
    `INSERT INTO findings (id, scan_id, page_id, category, rule_id, severity, title, description, recommendation,
       evidence_json, source, detected_by, confidence, needs_review, wcag_json, fingerprint, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const at = now();
  transaction(db, () => {
    for (const f of findings) {
      stmt.run(
        newId("fnd"),
        scanId,
        f.pageId,
        f.category,
        f.ruleId,
        f.severity,
        f.title,
        f.description,
        f.recommendation ?? null,
        f.evidence ? JSON.stringify(f.evidence) : null,
        f.source,
        f.detectedBy,
        f.confidence,
        Number(f.needsReview ?? false),
        f.wcag ? JSON.stringify(f.wcag) : null,
        fingerprintOf(f, urlOf(f.pageId)),
        at,
      );
    }
  });
}

export function insertMetric(
  db,
  scanId,
  {
    pageId = null,
    key,
    device = "",
    value = null,
    unit = null,
    status = "measured",
    source,
    reason = null,
    details = null,
  },
) {
  db.prepare(
    `INSERT INTO metrics (scan_id, page_id, key, device, value, unit, status, source, reason, details_json, measured_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    scanId,
    pageId,
    key,
    device,
    value,
    unit,
    status,
    source,
    reason,
    details ? JSON.stringify(details) : null,
    now(),
  );
}

const toFinding = (r) => ({
  id: r.id,
  pageId: r.page_id,
  category: r.category,
  ruleId: r.rule_id,
  severity: r.severity,
  title: r.title,
  description: r.description,
  recommendation: r.recommendation,
  evidence: r.evidence_json ? JSON.parse(r.evidence_json) : null,
  source: r.source,
  detectedBy: r.detected_by,
  confidence: r.confidence,
  needsReview: Boolean(r.needs_review),
  wcag: r.wcag_json ? JSON.parse(r.wcag_json) : null,
  fingerprint: r.fingerprint,
  pageUrl: r.page_url ?? null,
  pageTitle: r.page_title ?? null,
});

export function listFindings(db, scanId, { category, severity, pageId, q, limit = 2000 } = {}) {
  const where = ["f.scan_id = ?"];
  const args = [scanId];
  if (category) (where.push("f.category = ?"), args.push(category));
  if (severity) (where.push("f.severity = ?"), args.push(severity));
  if (pageId) (where.push("f.page_id = ?"), args.push(pageId));
  if (q) {
    where.push("(f.title LIKE ? OR f.rule_id LIKE ? OR p.final_url LIKE ? OR f.wcag_json LIKE ?)");
    const like = `%${q.replace(/[%_]/g, "")}%`;
    args.push(like, like, like, like);
  }
  args.push(limit);
  return db
    .prepare(
      `SELECT f.*, p.final_url AS page_url, p.title AS page_title FROM findings f LEFT JOIN pages p ON p.id = f.page_id
       WHERE ${where.join(" AND ")}
       ORDER BY CASE f.severity WHEN 'critical' THEN 0 WHEN 'serious' THEN 1 WHEN 'moderate' THEN 2 ELSE 3 END, f.rule_id, p.final_url
       LIMIT ?`,
    )
    .all(...args)
    .map(toFinding);
}

export function listMetrics(db, scanId, { pageId, keyPrefix } = {}) {
  const where = ["scan_id = ?"];
  const args = [scanId];
  if (pageId !== undefined)
    (where.push(pageId === null ? "page_id IS NULL" : "page_id = ?"), pageId !== null && args.push(pageId));
  if (keyPrefix) (where.push("key LIKE ?"), args.push(`${keyPrefix}%`));
  return db
    .prepare(`SELECT * FROM metrics WHERE ${where.join(" AND ")}`)
    .all(...args)
    .map((r) => ({ ...r, details: r.details_json ? JSON.parse(r.details_json) : null }));
}

export function findingCounts(db, scanId) {
  return db
    .prepare(
      "SELECT category, severity, needs_review AS needsReview, COUNT(*) AS n FROM findings WHERE scan_id = ? GROUP BY category, severity, needs_review",
    )
    .all(scanId);
}
