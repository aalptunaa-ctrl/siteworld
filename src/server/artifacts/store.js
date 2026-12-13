/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { now } from "../db/index.js";
import { newId } from "../db/scan-repository.js";
import { serverEnv } from "../env.js";

/**
 * Files produced by analysis (screenshots), stored on disk next to the
 * database: <root>/<scanId>/<artifactId>.<ext>. The table holds metadata;
 * paths are generated here and never come from a request.
 */

export function defaultArtifactRoot() {
  return path.join(path.dirname(serverEnv().SITEWORLD_DB_PATH), "artifacts");
}

const EXT = { "image/jpeg": "jpg", "image/png": "png" };

export function saveArtifact(
  db,
  root,
  scanId,
  { pageId = null, kind, viewport = null, width, height, mime, buffer },
) {
  const id = newId("art");
  const rel = `${scanId}/${id}.${EXT[mime] ?? "bin"}`;
  mkdirSync(path.join(root, scanId), { recursive: true });
  writeFileSync(path.join(root, rel), buffer);
  db.prepare(
    `INSERT INTO artifacts (id, scan_id, page_id, kind, viewport, width, height, mime, bytes, path, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, scanId, pageId, kind, viewport, width ?? null, height ?? null, mime, buffer.length, rel, now());
  return id;
}

export function listArtifacts(db, scanId, { pageId } = {}) {
  const rows = pageId
    ? db
        .prepare("SELECT * FROM artifacts WHERE scan_id = ? AND page_id = ? ORDER BY created_at")
        .all(scanId, pageId)
    : db.prepare("SELECT * FROM artifacts WHERE scan_id = ? ORDER BY created_at").all(scanId);
  return rows.map(toArtifact);
}

/** pageId → artifact id: the page's above-the-fold snapshot, else its laptop screenshot. */
export function thumbnailArtifacts(db, scanId) {
  const byPage = new Map();
  for (const a of listArtifacts(db, scanId)) {
    if (!a.pageId) continue;
    if (a.kind === "thumbnail") byPage.set(a.pageId, a.id);
    else if (a.kind === "screenshot" && a.viewport === "laptop" && !byPage.has(a.pageId))
      byPage.set(a.pageId, a.id);
  }
  return byPage;
}

/** @returns {{ artifact: object, body: Buffer } | null} */
export function readArtifact(db, root, scanId, artifactId) {
  const row = db.prepare("SELECT * FROM artifacts WHERE scan_id = ? AND id = ?").get(scanId, artifactId);
  if (!row) return null;
  const file = path.resolve(root, row.path);
  if (!file.startsWith(path.resolve(root) + path.sep)) return null;
  try {
    return { artifact: toArtifact(row), body: readFileSync(file) };
  } catch {
    return null;
  }
}

/** Remove a scan's artifacts (rows and files) before analysis re-runs. */
export function clearArtifacts(db, root, scanId) {
  db.prepare("DELETE FROM artifacts WHERE scan_id = ?").run(scanId);
  if (/^[\w-]+$/.test(scanId)) rmSync(path.join(root, scanId), { recursive: true, force: true });
}

const toArtifact = (r) => ({
  id: r.id,
  pageId: r.page_id,
  kind: r.kind,
  viewport: r.viewport,
  width: r.width,
  height: r.height,
  mime: r.mime,
  bytes: r.bytes,
});
