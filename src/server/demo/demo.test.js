/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_LIMITS } from "../crawler/crawl.js";
import { openDatabase } from "../db/index.js";
import { createScan, updateScan, upsertProject } from "../db/scan-repository.js";
import { resetServerEnv, serverEnv } from "../env.js";
import { clientIp } from "../http/client-ip.js";
import { purgeOldScans } from "../maintenance/retention.js";
import { claimJob, enqueueJob } from "../queue/job-queue.js";
import { queuePosition, recentScans, startScan } from "../services/scan-service.js";

import {
  assertAcceptingScans,
  assertWithinQuota,
  capLimits,
  hashClient,
  publicConfig,
  recordScanStart,
} from "./policy.js";
import { verifyTurnstile } from "./turnstile.js";

/** A parsed server env with overrides, without touching process.env. */
function envWith(vars) {
  vi.stubEnv("SITEWORLD_DB_PATH", ":memory:");
  for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
  resetServerEnv();
  return serverEnv();
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnv();
});

function scanFor(db, host, { status = "completed", createdAt } = {}) {
  const project = upsertProject(db, { host, rootUrl: `https://${host}/` });
  const scan = createScan(db, {
    projectId: project.id,
    requestedUrl: `https://${host}/`,
    limits: DEFAULT_LIMITS,
  });
  updateScan(db, scan.id, { status });
  if (createdAt) db.prepare("UPDATE scans SET created_at = ? WHERE id = ?").run(createdAt, scan.id);
  return scan.id;
}

describe("demo settings", () => {
  it("are off by default and keep results forever", () => {
    const env = envWith({});
    expect(env.SITEWORLD_DEMO_MODE).toBe(false);
    expect(env.SITEWORLD_RETENTION_DAYS).toBe(0);
    expect(publicConfig(env)).toMatchObject({ demo: false, scansEnabled: true, maxPages: null });
    expect(capLimits(DEFAULT_LIMITS, env)).toEqual(DEFAULT_LIMITS);
  });

  it("cap scans, default to 7-day retention and expose no secrets in demo mode", () => {
    const env = envWith({
      SITEWORLD_DEMO_MODE: "true",
      SITEWORLD_DEMO_MAX_PAGES: "50",
      TURNSTILE_SITE_KEY: "site-key",
      TURNSTILE_SECRET_KEY: "secret-key",
    });
    expect(env.SITEWORLD_RETENTION_DAYS).toBe(7);
    expect(capLimits(DEFAULT_LIMITS, env)).toMatchObject({
      maxPages: 50,
      maxDurationMs: 5 * 60_000,
      maxRenders: 15,
      maxDepth: DEFAULT_LIMITS.maxDepth,
    });
    const config = publicConfig(env);
    expect(config).toMatchObject({ demo: true, maxPages: 50, scansPerDay: 3, retentionDays: 7 });
    expect(config.turnstileSiteKey).toBe("site-key");
    expect(JSON.stringify(config)).not.toContain("secret-key");
  });

  it("list the featured example cities, ignoring malformed ids", () => {
    const env = envWith({ SITEWORLD_FEATURED_SCANS: " scn_abcdef1, nope ,scn_xyz-123 " });
    expect(publicConfig(env).featuredScans).toEqual(["scn_abcdef1", "scn_xyz-123"]);
    vi.unstubAllEnvs();
    expect(publicConfig(envWith({})).featuredScans).toEqual([]);
  });

  it("hide the bot-check key unless the secret is configured too", () => {
    expect(publicConfig(envWith({ TURNSTILE_SITE_KEY: "site-key" })).turnstileSiteKey).toBeNull();
  });
});

describe("demo admission", () => {
  it("refuses scans while the kill switch is off, before any network work", async () => {
    envWith({ SITEWORLD_SCANS_ENABLED: "false" });
    const db = openDatabase(":memory:");
    const verifyBot = vi.fn();
    await expect(
      startScan({ url: "https://example.com" }, { db, runner: () => {}, verifyBot }),
    ).rejects.toMatchObject({ code: "scans_paused", status: 503 });
    expect(verifyBot).not.toHaveBeenCalled();
  });

  it("turns new scans away when the queue is full", () => {
    const env = envWith({ SITEWORLD_DEMO_MODE: "1", SITEWORLD_DEMO_MAX_QUEUE: "2" });
    const db = openDatabase(":memory:");
    enqueueJob(db, { type: "scan.crawl", payload: { scanId: "scn_a" } });
    expect(() => assertAcceptingScans(db, env)).not.toThrow();
    enqueueJob(db, { type: "scan.crawl", payload: { scanId: "scn_b" } });
    expect(() => assertAcceptingScans(db, env)).toThrow(/busy/);
  });

  it("applies the per-visitor daily quota by hashed address", () => {
    const env = envWith({ SITEWORLD_DEMO_MODE: "1", SITEWORLD_DEMO_SCANS_PER_IP_PER_DAY: "2" });
    const db = openDatabase(":memory:");
    for (let i = 0; i < 2; i++) {
      assertWithinQuota(db, "203.0.113.7", env);
      recordScanStart(db, "203.0.113.7", env);
    }
    expect(() => assertWithinQuota(db, "203.0.113.7", env)).toThrow(/today's demo scans/);
    expect(() => assertWithinQuota(db, "203.0.113.8", env)).not.toThrow();
    // The address itself is never stored.
    const rows = db.prepare("SELECT client_hash FROM demo_scan_log").all();
    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain("203.0.113.7");
    expect(rows[0].client_hash).toBe(hashClient("203.0.113.7", env));
  });

  it("stops the whole demo at the global daily cap", () => {
    const env = envWith({ SITEWORLD_DEMO_MODE: "1", SITEWORLD_DEMO_SCANS_PER_DAY: "2" });
    const db = openDatabase(":memory:");
    scanFor(db, "a.example");
    scanFor(db, "b.example");
    expect(() => assertWithinQuota(db, "203.0.113.9", env)).toThrow(/today's scan limit/);
  });

  it("checks the bot-check token with Cloudflare and fails closed", async () => {
    const env = envWith({ TURNSTILE_SITE_KEY: "k", TURNSTILE_SECRET_KEY: "s" });
    const ok = vi.fn(async () => ({ json: async () => ({ success: true }) }));
    await verifyTurnstile("token", "203.0.113.7", { env, fetchImpl: ok });
    const body = ok.mock.calls[0][1].body;
    expect(body.get("secret")).toBe("s");
    expect(body.get("remoteip")).toBe("203.0.113.7");

    const rejected = vi.fn(async () => ({ json: async () => ({ success: false }) }));
    await expect(verifyTurnstile("token", "x", { env, fetchImpl: rejected })).rejects.toMatchObject({
      status: 403,
    });
    const down = vi.fn(async () => {
      throw new Error("network down");
    });
    await expect(verifyTurnstile("token", "x", { env, fetchImpl: down })).rejects.toMatchObject({
      status: 403,
    });
    await expect(verifyTurnstile(undefined, "x", { env, fetchImpl: ok })).rejects.toMatchObject({
      status: 403,
    });
    // Not configured: nothing to check.
    vi.unstubAllEnvs();
    await expect(verifyTurnstile(undefined, "x", { env: envWith({}) })).resolves.toBeUndefined();
  });
});

describe("client address", () => {
  const req = (headers) => new Request("http://localhost/", { headers });
  it("trusts CF-Connecting-IP only behind Cloudflare", () => {
    const headers = { "cf-connecting-ip": "198.51.100.4", "x-forwarded-for": "1.2.3.4, 198.51.100.4" };
    expect(clientIp(req(headers), "cloudflare")).toBe("198.51.100.4");
    expect(clientIp(req(headers), "forwarded")).toBe("1.2.3.4");
    expect(clientIp(req({}), "forwarded")).toBe("local");
  });
});

describe("unlisted results", () => {
  it("lists no one's scans in demo mode, only the ids a visitor asks for", () => {
    const db = openDatabase(":memory:");
    const a = scanFor(db, "a.example");
    scanFor(db, "b.example");
    expect(recentScans({ db, demo: true })).toEqual([]);
    expect(recentScans({ db, demo: false })).toHaveLength(2);
    expect(recentScans({ db, demo: true, ids: [a, "scn_missing1", "bogus"] }).map((s) => s.id)).toEqual([a]);
  });
});

describe("housekeeping", () => {
  it("deletes expired and over-cap finished scans with their files, never running ones", () => {
    const db = openDatabase(":memory:");
    const root = mkdtempSync(path.join(tmpdir(), "sw-retention-"));
    const nowMs = Date.parse("2026-11-16T12:00:00Z");
    const daysAgo = (d) => new Date(nowMs - d * 86_400_000).toISOString();
    const old = scanFor(db, "old.example", { createdAt: daysAgo(10) });
    const oldRunning = scanFor(db, "busy.example", { status: "running", createdAt: daysAgo(10) });
    const fresh1 = scanFor(db, "fresh1.example", { createdAt: daysAgo(2) });
    const fresh2 = scanFor(db, "fresh2.example", { createdAt: daysAgo(1) });
    const addFile = (scanId, bytes) => {
      mkdirSync(path.join(root, scanId), { recursive: true });
      writeFileSync(path.join(root, scanId, "a.jpg"), "x");
      db.prepare(
        "INSERT INTO artifacts (id, scan_id, kind, mime, bytes, path, created_at) VALUES (?, ?, 'screenshot', 'image/jpeg', ?, ?, ?)",
      ).run(`art_${scanId}`, scanId, bytes, `${scanId}/a.jpg`, daysAgo(0));
    };
    for (const id of [old, fresh1, fresh2]) addFile(id, 600);
    enqueueJob(db, { type: "scan.crawl", payload: { scanId: old } });

    const result = purgeOldScans(db, { root, retentionDays: 7, maxArtifactBytes: 1000, nowMs });
    expect(result).toEqual({ expired: 1, overCap: 1 });
    const left = db
      .prepare("SELECT id FROM scans ORDER BY created_at")
      .all()
      .map((r) => r.id);
    expect(left).toEqual([oldRunning, fresh2]);
    expect(existsSync(path.join(root, old))).toBe(false);
    expect(existsSync(path.join(root, fresh1))).toBe(false);
    expect(existsSync(path.join(root, fresh2))).toBe(true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM jobs").get().n).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM projects").get().n).toBe(2);
  });

  it("never deletes the featured example cities", () => {
    const db = openDatabase(":memory:");
    const root = mkdtempSync(path.join(tmpdir(), "sw-retention-"));
    const nowMs = Date.parse("2026-11-16T12:00:00Z");
    const old = new Date(nowMs - 30 * 86_400_000).toISOString();
    const featured = scanFor(db, "apple.example", { createdAt: old });
    const other = scanFor(db, "other.example", { createdAt: old });
    for (const id of [featured, other])
      db.prepare(
        "INSERT INTO artifacts (id, scan_id, kind, mime, bytes, path, created_at) VALUES (?, ?, 'screenshot', 'image/jpeg', 900, ?, ?)",
      ).run(`art_${id}`, id, `${id}/a.jpg`, old);
    const result = purgeOldScans(db, {
      root,
      retentionDays: 7,
      maxArtifactBytes: 100,
      keep: [featured],
      nowMs,
    });
    expect(result).toEqual({ expired: 1, overCap: 0 });
    expect(db.prepare("SELECT id FROM scans").all()).toEqual([{ id: featured }]);
  });
});

describe("scan bundles", () => {
  it("move a finished scan with its screenshots into another database", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "sw-bundle-"));
    const script = path.resolve("scripts/scan-bundle.mjs");
    const run = (dbFile, ...args) =>
      execFileSync(process.execPath, [script, ...args], {
        env: { ...process.env, SITEWORLD_DB_PATH: dbFile },
        stdio: "pipe",
      });

    const srcFile = path.join(dir, "src", "siteworld.db");
    const src = openDatabase(srcFile);
    const id = scanFor(src, "apple.example");
    const pageId = "pg_home01";
    src
      .prepare(
        "INSERT INTO pages (id, scan_id, url, normalized_url, final_url, discovered_via, fetched_at) VALUES (?, ?, 'https://apple.example/', 'https://apple.example/', 'https://apple.example/', 'seed', ?)",
      )
      .run(pageId, id, new Date().toISOString());
    src
      .prepare(
        "INSERT INTO scan_events (scan_id, seq, type, payload_json, at) VALUES (?, 1, 'scan.completed', '{}', ?)",
      )
      .run(id, new Date().toISOString());
    mkdirSync(path.join(dir, "src", "artifacts", id), { recursive: true });
    writeFileSync(path.join(dir, "src", "artifacts", id, "a.jpg"), "jpeg");
    src
      .prepare(
        "INSERT INTO artifacts (id, scan_id, page_id, kind, mime, bytes, path, created_at) VALUES ('art_1', ?, ?, 'thumbnail', 'image/jpeg', 4, ?, ?)",
      )
      .run(id, pageId, `${id}/a.jpg`, new Date().toISOString());
    src.close();

    // The server already knows the host under another project, plus an unrelated scan.
    const dstFile = path.join(dir, "dst", "siteworld.db");
    const dst = openDatabase(dstFile);
    const kept = scanFor(dst, "apple.example");
    dst.close();

    run(srcFile, "export", path.join(dir, "bundle"), id);
    run(dstFile, "import", path.join(dir, "bundle"));
    run(dstFile, "import", path.join(dir, "bundle")); // idempotent

    const check = openDatabase(dstFile);
    expect(check.prepare("SELECT COUNT(*) AS n FROM scans").get().n).toBe(2);
    expect(check.prepare("SELECT COUNT(*) AS n FROM projects").get().n).toBe(1);
    expect(check.prepare("SELECT id FROM scans WHERE id = ?").get(kept)).toBeTruthy();
    expect(check.prepare("SELECT COUNT(*) AS n FROM pages WHERE scan_id = ?").get(id).n).toBe(1);
    expect(check.prepare("SELECT seq FROM scan_events WHERE scan_id = ?").all(id)).toEqual([{ seq: 1 }]);
    expect(check.prepare("SELECT page_id FROM artifacts WHERE scan_id = ?").get(id).page_id).toBe(pageId);
    expect(readFileSync(path.join(dir, "dst", "artifacts", id, "a.jpg"), "utf8")).toBe("jpeg");
    check.close();
  });
});

describe("queue position", () => {
  it("counts the scans queued before one and those crawling now", () => {
    const env = envWith({ SITEWORLD_MAX_ACTIVE_SCANS: "1" });
    const db = openDatabase(":memory:");
    const ids = ["a.example", "b.example", "c.example"].map((host) => {
      const id = scanFor(db, host, { status: "queued" });
      enqueueJob(db, { type: "scan.crawl", payload: { scanId: id }, dedupeKey: `scan:${id}` });
      return id;
    });
    expect(queuePosition(db, ids[2], env)).toEqual({ ahead: 2, running: 0, slots: 1 });

    claimJob(db, ["scan.crawl"]); // the first starts crawling
    expect(queuePosition(db, ids[0], env)).toBeNull();
    expect(queuePosition(db, ids[1], env)).toEqual({ ahead: 0, running: 1, slots: 1 });
    expect(queuePosition(db, ids[2], env)).toEqual({ ahead: 1, running: 1, slots: 1 });
    db.close();
  });
});

describe("job priority", () => {
  it("runs what a visitor waits on first, then the oldest", () => {
    const db = openDatabase(":memory:");
    const types = ["page.thumbnails", "scan.crawl", "scan.crawl", "scan.analyze", "page.content"];
    types.forEach((type, i) => enqueueJob(db, { type, payload: { n: i } }));
    const order = [];
    for (let job; (job = claimJob(db, [...new Set(types)]));) order.push([job.type, job.payload.n]);
    expect(order).toEqual([
      ["page.content", 4],
      ["scan.analyze", 3],
      ["scan.crawl", 1],
      ["scan.crawl", 2],
      ["page.thumbnails", 0],
    ]);
    db.close();
  });
});

describe("analytics token", () => {
  it("reaches the browser only when set", () => {
    expect(publicConfig(envWith({})).analyticsToken).toBeNull();
    expect(publicConfig(envWith({ SITEWORLD_CF_ANALYTICS_TOKEN: "0123abcd4567ef89" })).analyticsToken).toBe(
      "0123abcd4567ef89",
    );
  });
});
