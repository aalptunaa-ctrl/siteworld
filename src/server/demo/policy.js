/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createHash, randomBytes } from "node:crypto";

import { AppError } from "@/lib/errors.js";

import { now } from "../db/index.js";
import { serverEnv } from "../env.js";

/**
 * Public-demo rules: what a visitor may start, and how much of the server
 * one scan may use. Outside demo mode only the kill switch applies.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const DEMO_CAPS = Object.freeze({ maxDurationMs: 5 * 60_000, maxRenders: 15, concurrency: 3 });

/** Settings the browser may know about (no secrets). */
export function publicConfig(env = serverEnv()) {
  return {
    demo: env.SITEWORLD_DEMO_MODE,
    scansEnabled: env.SITEWORLD_SCANS_ENABLED,
    maxPages: env.SITEWORLD_DEMO_MODE ? env.SITEWORLD_DEMO_MAX_PAGES : null,
    scansPerDay: env.SITEWORLD_DEMO_MODE ? env.SITEWORLD_DEMO_SCANS_PER_IP_PER_DAY : null,
    retentionDays: env.SITEWORLD_RETENTION_DAYS || null,
    turnstileSiteKey: env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY ? env.TURNSTILE_SITE_KEY : null,
    contactEmail: env.SITEWORLD_CONTACT_EMAIL ?? null,
    repoUrl: env.SITEWORLD_REPO_URL ?? null,
    analyticsToken: env.SITEWORLD_CF_ANALYTICS_TOKEN ?? null,
    featuredScans: env.SITEWORLD_FEATURED_SCANS,
  };
}

/** Requested crawl limits, lowered to the demo's caps when demo mode is on. */
export function capLimits(limits, env = serverEnv()) {
  if (!env.SITEWORLD_DEMO_MODE) return limits;
  return {
    ...limits,
    maxPages: Math.min(limits.maxPages, env.SITEWORLD_DEMO_MAX_PAGES),
    maxDurationMs: Math.min(limits.maxDurationMs, DEMO_CAPS.maxDurationMs),
    maxRenders: Math.min(limits.maxRenders, DEMO_CAPS.maxRenders),
    concurrency: Math.min(limits.concurrency, DEMO_CAPS.concurrency),
  };
}

let processSalt;
/** Quota records keep a salted hash, never the address. */
export function hashClient(ip, env = serverEnv()) {
  processSalt ??= randomBytes(16).toString("hex");
  return createHash("sha256")
    .update(`${env.SITEWORLD_IP_SALT ?? processSalt}:${ip}`)
    .digest("base64url")
    .slice(0, 22);
}

const queuedScans = (db) =>
  db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE type = 'scan.crawl' AND status = 'queued'").get().n;

/** Throws when the server shouldn't take another scan right now (kill switch, full queue). */
export function assertAcceptingScans(db, env = serverEnv()) {
  if (!env.SITEWORLD_SCANS_ENABLED)
    throw new AppError(
      "scans_paused",
      "Scanning is paused on this demo right now. You can still explore the demo city.",
      { status: 503 },
    );
  if (env.SITEWORLD_DEMO_MODE && queuedScans(db) >= env.SITEWORLD_DEMO_MAX_QUEUE)
    throw new AppError("busy", "The demo is busy. Try again in a few minutes.", { status: 503 });
}

/** Throws when this client, or the whole demo, has used today's scans. */
export function assertWithinQuota(db, ip, env = serverEnv()) {
  if (!env.SITEWORLD_DEMO_MODE) return;
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const total = db.prepare("SELECT COUNT(*) AS n FROM scans WHERE created_at > ?").get(since).n;
  if (total >= env.SITEWORLD_DEMO_SCANS_PER_DAY)
    throw new AppError("quota_exceeded", "The demo has reached today's scan limit. Try again tomorrow.", {
      status: 429,
    });
  const mine = db
    .prepare("SELECT COUNT(*) AS n FROM demo_scan_log WHERE client_hash = ? AND created_at > ?")
    .get(hashClient(ip, env), since).n;
  if (mine >= env.SITEWORLD_DEMO_SCANS_PER_IP_PER_DAY)
    throw new AppError("quota_exceeded", "You've used all of today's demo scans. Try again tomorrow.", {
      status: 429,
    });
}

export function recordScanStart(db, ip, env = serverEnv()) {
  if (!env.SITEWORLD_DEMO_MODE) return;
  db.prepare("INSERT INTO demo_scan_log (client_hash, created_at) VALUES (?, ?)").run(
    hashClient(ip, env),
    now(),
  );
}
