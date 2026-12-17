/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import path from "node:path";

import { z } from "zod";

/**
 * Server-only configuration. Never import this from client code; nothing
 * here is prefixed NEXT_PUBLIC_, so Next.js never inlines it into bundles.
 * Read at runtime, so one Docker image works for every deployment.
 */
const flag = (fallback) =>
  z
    .enum(["1", "0", "true", "false", "yes", "no", "on", "off"])
    .default(fallback ? "1" : "0")
    .transform((v) => ["1", "true", "yes", "on"].includes(v));

const schema = z.object({
  SITEWORLD_DB_PATH: z.string().default(path.join(process.cwd(), ".data", "siteworld.db")),
  SITEWORLD_USER_AGENT: z.string().default("SiteWorldBot/0.2 (website structure scanner)"),
  /** Chrome channel used for JavaScript rendering ("chrome", "msedge", or "none" to disable). */
  SITEWORLD_BROWSER_CHANNEL: z.string().default("chrome"),
  /** Path to a Chrome/Chromium binary; overrides the channel (Docker, Linux ARM). */
  SITEWORLD_BROWSER_PATH: z.string().optional(),
  SITEWORLD_MAX_ACTIVE_SCANS: z.coerce.number().int().min(1).max(8).default(2),

  // ── Public demo ─────────────────────────────────────────────────────────
  /** Public-demo mode: smaller scans, quotas, unlisted results. */
  SITEWORLD_DEMO_MODE: flag(false),
  /** Kill switch: false refuses new scans (the demo city still works). */
  SITEWORLD_SCANS_ENABLED: flag(true),
  SITEWORLD_DEMO_MAX_PAGES: z.coerce.number().int().min(1).max(2000).default(100),
  SITEWORLD_DEMO_SCANS_PER_IP_PER_DAY: z.coerce.number().int().min(1).max(1000).default(3),
  SITEWORLD_DEMO_SCANS_PER_DAY: z.coerce.number().int().min(1).max(100_000).default(150),
  /** Scans allowed to wait in the queue before new ones are turned away. */
  SITEWORLD_DEMO_MAX_QUEUE: z.coerce.number().int().min(1).max(1000).default(10),
  /** Delete finished scans after this many days (0 = keep forever; demo default 7). */
  SITEWORLD_RETENTION_DAYS: z.coerce.number().min(0).max(3650).optional(),
  /** Screenshot storage cap in MB; the oldest finished scans go first (0 = no cap). */
  SITEWORLD_MAX_ARTIFACT_MB: z.coerce.number().min(0).default(0),
  /** Where the client address comes from: "cloudflare" (CF-Connecting-IP) or "forwarded" (X-Forwarded-For). */
  SITEWORLD_TRUST_PROXY: z.enum(["forwarded", "cloudflare"]).default("forwarded"),
  /** Salt for hashing client addresses in quota records (random per process if unset). */
  SITEWORLD_IP_SALT: z.string().optional(),
  /** Contact address shown on the terms, privacy and bot pages. */
  SITEWORLD_CONTACT_EMAIL: z.string().optional(),
  /**
   * Cloudflare Web Analytics site token (cookie-free visit counts). Public by
   * design: it ends up in every page. The privacy page mentions analytics only
   * while it is set.
   */
  SITEWORLD_CF_ANALYTICS_TOKEN: z
    .string()
    .regex(/^[\w-]{8,64}$/)
    .optional(),
  /** Public source repository, linked from the footer and legal pages. */
  SITEWORLD_REPO_URL: z.string().url().optional(),
  /** Example cities: comma-separated scan ids shown to every visitor and never purged. */
  SITEWORLD_FEATURED_SCANS: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter((id) => /^scn_[\w-]{6,40}$/.test(id))
        .slice(0, 6),
    ),
  // ── Operator stats page (all three set = enabled) ─────────────────────────
  /** Secret path segment: the page lives at /ops/<this>. Random, at least 24 characters. */
  // Validated in server/admin/auth.js: a malformed value turns the page off, not the app.
  SITEWORLD_ADMIN_PATH: z.string().optional(),
  /** scrypt hash of the password, from `node scripts/admin-setup.mjs` (never the password itself). */
  SITEWORLD_ADMIN_PASSWORD_HASH: z.string().optional(),
  /** Key that signs the session cookie. Random, at least 32 characters. */
  SITEWORLD_ADMIN_SECRET: z.string().optional(),
  /** Cloudflare Turnstile: both set = a challenge before every scan. */
  TURNSTILE_SITE_KEY: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
});

const KEYS = Object.keys(schema.shape);

let cached;
export function serverEnv() {
  if (cached) return cached;
  const raw = {};
  for (const key of KEYS) raw[key] = process.env[key]?.trim() || undefined;
  const env = schema.parse(raw);
  env.SITEWORLD_RETENTION_DAYS ??= env.SITEWORLD_DEMO_MODE ? 7 : 0;
  cached = env;
  return cached;
}

/** Tests only: re-read the environment. */
export function resetServerEnv() {
  cached = undefined;
}

/** Robots.txt product token matched against User-agent groups. */
export const ROBOTS_TOKEN = "SiteWorldBot";

/** Playwright launch options: an explicit binary wins over the channel. */
export function browserLaunchOptions(channel) {
  const executablePath = serverEnv().SITEWORLD_BROWSER_PATH;
  return executablePath ? { executablePath, headless: true } : { channel, headless: true };
}
