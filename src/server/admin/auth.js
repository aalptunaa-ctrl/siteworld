/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

import { serverEnv } from "../env.js";

/**
 * The operator's stats page: one person, one password.
 *
 * - It lives at a secret path (/ops/<SITEWORLD_ADMIN_PATH>); any other path
 *   there is an ordinary 404 (see src/proxy.js).
 * - The server keeps only an scrypt hash of the password.
 * - A signed, HttpOnly, SameSite=Strict cookie holds the session for a few
 *   hours. Its key is derived from the secret *and* the password hash, so a
 *   new password ends every open session.
 * - Sign-in attempts are rate limited per address and in total.
 */

export const SESSION_COOKIE = "sw_ops";
export const SESSION_HOURS = 8;
const SCRYPT_MAXMEM = 256 * 1024 * 1024;

const PATH_RE = /^[\w-]{24,128}$/;
// colons, not dollar signs: .env and Docker env files expand $NAME
const HASH_RE = /^scrypt:(\d+):(\d+):(\d+):([\w-]+):([\w-]+)$/;

/** The page's settings, or null when it is off (any of the three missing or malformed). */
export function adminConfig(env = serverEnv()) {
  const path = env.SITEWORLD_ADMIN_PATH;
  const hash = env.SITEWORLD_ADMIN_PASSWORD_HASH;
  const secret = env.SITEWORLD_ADMIN_SECRET;
  if (!path || !PATH_RE.test(path) || !hash || !HASH_RE.test(hash) || !secret || secret.length < 32) return null;
  return { path, hash, secret };
}

/** Constant-time string comparison (lengths may differ). */
export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  const len = Math.max(x.length, y.length, 1);
  const px = Buffer.alloc(len);
  const py = Buffer.alloc(len);
  x.copy(px);
  y.copy(py);
  return timingSafeEqual(px, py) && x.length === y.length;
}

const scryptAsync = (password, salt, keylen, options) =>
  new Promise((resolve, reject) =>
    scrypt(password, salt, keylen, options, (error, key) => (error ? reject(error) : resolve(key))),
  );

/** `scrypt:N:r:p:salt:hash` (base64url), for SITEWORLD_ADMIN_PASSWORD_HASH. */
export async function hashPassword(password, { N = 2 ** 16, r = 8, p = 1 } = {}) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password.normalize("NFKC"), salt, 32, { N, r, p, maxmem: SCRYPT_MAXMEM });
  return `scrypt:${N}:${r}:${p}:${salt.toString("base64url")}:${key.toString("base64url")}`;
}

export async function verifyPassword(password, stored) {
  const m = HASH_RE.exec(stored ?? "");
  if (!m || typeof password !== "string" || !password || password.length > 1024) return false;
  const [, N, r, p, salt, hash] = m;
  const expected = Buffer.from(hash, "base64url");
  const key = await scryptAsync(password.normalize("NFKC"), Buffer.from(salt, "base64url"), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT_MAXMEM,
  });
  return timingSafeEqual(key, expected);
}

const signingKey = ({ secret, hash }) => createHmac("sha256", secret).update(`session:${hash}`).digest();
const sign = (config, data) => createHmac("sha256", signingKey(config)).update(data).digest("base64url");

/** A session value: `<expires ms>.<nonce>.<signature>`. */
export function createSession(config, nowMs = Date.now()) {
  const data = `${nowMs + SESSION_HOURS * 3600_000}.${randomBytes(12).toString("base64url")}`;
  return `${data}.${sign(config, data)}`;
}

export function verifySession(config, value, nowMs = Date.now()) {
  if (!config || typeof value !== "string" || value.length > 200) return false;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  const [expires, nonce, signature] = parts;
  if (!safeEqual(signature, sign(config, `${expires}.${nonce}`))) return false;
  const exp = Number(expires);
  return Number.isFinite(exp) && exp > nowMs && exp - nowMs <= SESSION_HOURS * 3600_000;
}

// ── Sign-in throttling (in memory, per server) ─────────────────────────────
const attempts = new Map();
const PER_CLIENT = { limit: 5, windowMs: 15 * 60_000 };
const OVERALL = { limit: 30, windowMs: 60 * 60_000 };

function hits(key, windowMs, nowMs) {
  const list = (attempts.get(key) ?? []).filter((t) => nowMs - t < windowMs);
  attempts.set(key, list);
  return list;
}

/** True when this client may try a password now. */
export function mayAttempt(client, nowMs = Date.now()) {
  return (
    hits(`c:${client}`, PER_CLIENT.windowMs, nowMs).length < PER_CLIENT.limit &&
    hits("all", OVERALL.windowMs, nowMs).length < OVERALL.limit
  );
}

/** Counts a failed attempt against the client and against the page as a whole. */
export function recordFailure(client, nowMs = Date.now()) {
  hits(`c:${client}`, PER_CLIENT.windowMs, nowMs).push(nowMs);
  hits("all", OVERALL.windowMs, nowMs).push(nowMs);
  if (attempts.size > 5000)
    for (const [k, v] of attempts) if (!v.length || nowMs - v[v.length - 1] > OVERALL.windowMs) attempts.delete(k);
}

/** Tests only. */
export function resetAttempts() {
  attempts.clear();
}
