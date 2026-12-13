#!/usr/bin/env node
/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Move finished scans between SiteWorld databases — e.g. the example cities
 * scanned on a laptop onto the demo server.
 *
 *   node scripts/scan-bundle.mjs export <out-dir> <scanId> [scanId…]
 *   node scripts/scan-bundle.mjs import <bundle-dir>
 *
 * The database is SITEWORLD_DB_PATH (default .data/siteworld.db); screenshots
 * live in "artifacts" next to it. A bundle is a small SQLite file with the
 * scans' rows plus their screenshot folders. Import replaces a scan with the
 * same id and never touches other scans. Run import against a database the
 * app has already created (start the app once first).
 */

import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const dbPath = process.env.SITEWORLD_DB_PATH || path.join(process.cwd(), ".data", "siteworld.db");
const artifactRoot = path.join(path.dirname(dbPath), "artifacts");
const SCAN_ID = /^scn_[\w-]{6,40}$/;
// Child tables of a scan, parents first. Jobs and the crawl frontier are
// working state of a running scan and aren't moved.
const TABLES = [
  "pages",
  "links",
  "scan_events",
  "findings",
  "metrics",
  "sitemap_urls",
  "artifacts",
  "page_contents",
  "page_thumbnails",
];

function columns(db, schema, table) {
  const all = db.prepare(`SELECT name, type, pk FROM pragma_table_info(?, ?)`).all(table, schema);
  // A lone INTEGER primary key is the rowid: let the target renumber it.
  const keys = all.filter((c) => c.pk);
  const rowid = keys.length === 1 && keys[0].type.toUpperCase() === "INTEGER" ? keys[0].name : null;
  return all.filter((c) => c.name !== rowid);
}
const tableExists = (db, schema, table) =>
  db.prepare(`SELECT 1 FROM ${schema}.sqlite_master WHERE type = 'table' AND name = ?`).get(table);
const q = (name) => `"${name.replaceAll('"', '""')}"`;

function exportScans(outDir, ids) {
  if (!ids.length || ids.some((id) => !SCAN_ID.test(id)))
    throw new Error("Give one or more scan ids (scn_…).");
  if (!existsSync(dbPath)) throw new Error(`No database at ${dbPath}`);
  mkdirSync(outDir, { recursive: true });
  const bundle = path.join(outDir, "scans.db");
  rmSync(bundle, { force: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec(`ATTACH ${sqlString(bundle)} AS b`);
  const list = ids.map(sqlString).join(", ");
  const scans = db.prepare(`SELECT id, status FROM scans WHERE id IN (${list})`).all();
  for (const id of ids) {
    const scan = scans.find((s) => s.id === id);
    if (!scan) throw new Error(`Scan ${id} not found in ${dbPath}`);
    if (scan.status === "queued" || scan.status === "running")
      throw new Error(`Scan ${id} is still ${scan.status}.`);
  }
  db.exec(`CREATE TABLE b.scans AS SELECT * FROM scans WHERE id IN (${list})`);
  db.exec(`CREATE TABLE b.projects AS SELECT * FROM projects WHERE id IN (SELECT project_id FROM b.scans)`);
  for (const t of TABLES) db.exec(`CREATE TABLE b.${t} AS SELECT * FROM ${t} WHERE scan_id IN (${list})`);
  db.exec("DETACH b");
  db.close();
  for (const id of ids) {
    const from = path.join(artifactRoot, id);
    if (existsSync(from)) cpSync(from, path.join(outDir, "artifacts", id), { recursive: true });
  }
  console.log(`Exported ${ids.length} scan(s) to ${outDir}`);
}

function importScans(bundleDir) {
  const bundle = path.join(bundleDir, "scans.db");
  if (!existsSync(bundle)) throw new Error(`No scans.db in ${bundleDir}`);
  if (!existsSync(dbPath)) throw new Error(`No database at ${dbPath} — start SiteWorld once to create it.`);
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  db.exec(`ATTACH ${sqlString(bundle)} AS b`);
  const scans = db.prepare("SELECT * FROM b.scans").all();
  db.exec("BEGIN");
  try {
    for (const scan of scans) {
      if (!SCAN_ID.test(scan.id)) throw new Error(`Bad scan id in bundle: ${scan.id}`);
      // Hosts are unique: reuse the project the server already has for this host.
      const project = db.prepare("SELECT * FROM b.projects WHERE id = ?").get(scan.project_id);
      const existing = db.prepare("SELECT id FROM projects WHERE host = ?").get(project.host);
      const projectId = existing?.id ?? project.id;
      if (!existing) insertRow(db, "projects", project);
      db.prepare("DELETE FROM jobs WHERE json_extract(payload_json, '$.scanId') = ?").run(scan.id);
      db.prepare("DELETE FROM scans WHERE id = ?").run(scan.id); // cascades to its rows
      insertRow(db, "scans", { ...scan, project_id: projectId });
    }
    for (const t of TABLES) {
      if (!tableExists(db, "b", t) || !tableExists(db, "main", t)) continue;
      const mine = new Set(columns(db, "main", t).map((c) => c.name));
      const cols = columns(db, "b", t)
        .map((c) => c.name)
        .filter((c) => mine.has(c))
        .map(q)
        .join(", ");
      db.exec(`INSERT INTO main.${t} (${cols}) SELECT ${cols} FROM b.${t}`);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  db.exec("DETACH b");
  db.close();
  for (const { id } of scans) {
    const from = path.join(bundleDir, "artifacts", id);
    const to = path.join(artifactRoot, id);
    rmSync(to, { recursive: true, force: true });
    if (existsSync(from)) cpSync(from, to, { recursive: true });
  }
  console.log(`Imported ${scans.length} scan(s) into ${dbPath}: ${scans.map((s) => s.id).join(", ")}`);
}

function insertRow(db, table, row) {
  const mine = new Set(columns(db, "main", table).map((c) => c.name));
  const keys = Object.keys(row).filter((k) => mine.has(k));
  db.prepare(
    `INSERT INTO ${table} (${keys.map(q).join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`,
  ).run(...keys.map((k) => row[k]));
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

const [command, target, ...ids] = process.argv.slice(2);
try {
  if (command === "export" && target) exportScans(target, ids);
  else if (command === "import" && target) importScans(target);
  else {
    console.error("usage: scan-bundle.mjs export <out-dir> <scanId…> | import <bundle-dir>");
    process.exit(2);
  }
} catch (error) {
  console.error(`scan-bundle: ${error.message}`);
  process.exit(1);
}
