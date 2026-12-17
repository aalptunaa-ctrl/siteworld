/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_LIMITS } from "../crawler/crawl.js";
import { openDatabase } from "../db/index.js";
import { createScan, recordScanRequest, upsertProject } from "../db/scan-repository.js";
import { resetServerEnv, serverEnv } from "../env.js";
import { requestInfo } from "../http/request-info.js";
import { purgeOldScans } from "../maintenance/retention.js";

import {
  adminConfig,
  createSession,
  hashPassword,
  mayAttempt,
  recordFailure,
  resetAttempts,
  safeEqual,
  verifyPassword,
  verifySession,
} from "./auth.js";
import { describeUserAgent, scanStats } from "./stats.js";

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnv();
  resetAttempts();
});

const FAST = { N: 2 ** 10 }; // tests only; the real hash uses 2^16
const PATH = "A".repeat(32);
const SECRET = "s".repeat(40);

describe("operator page settings", () => {
  it("are off unless all three are set and well formed", async () => {
    const hash = await hashPassword("correct horse battery", FAST);
    const env = (vars) => {
      for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
      resetServerEnv();
      return serverEnv();
    };
    expect(adminConfig(env({}))).toBeNull();
    expect(adminConfig(env({ SITEWORLD_ADMIN_PATH: "short", SITEWORLD_ADMIN_PASSWORD_HASH: hash, SITEWORLD_ADMIN_SECRET: SECRET }))).toBeNull();
    expect(adminConfig(env({ SITEWORLD_ADMIN_PATH: PATH, SITEWORLD_ADMIN_PASSWORD_HASH: "plain", SITEWORLD_ADMIN_SECRET: SECRET }))).toBeNull();
    expect(adminConfig(env({ SITEWORLD_ADMIN_PATH: PATH, SITEWORLD_ADMIN_PASSWORD_HASH: hash, SITEWORLD_ADMIN_SECRET: "x" }))).toBeNull();
    expect(adminConfig(env({ SITEWORLD_ADMIN_PATH: PATH, SITEWORLD_ADMIN_PASSWORD_HASH: hash, SITEWORLD_ADMIN_SECRET: SECRET }))).toEqual({
      path: PATH,
      hash,
      secret: SECRET,
    });
  });
});

describe("passwords", () => {
  it("are stored as a salted scrypt hash and checked exactly", async () => {
    const a = await hashPassword("correct horse battery", FAST);
    const b = await hashPassword("correct horse battery", FAST);
    expect(a).toMatch(/^scrypt:1024:8:1:[\w-]+:[\w-]+$/);
    expect(a).not.toBe(b); // a fresh salt every time
    expect(a).not.toContain("horse");
    expect(await verifyPassword("correct horse battery", a)).toBe(true);
    expect(await verifyPassword("correct horse batterY", a)).toBe(false);
    expect(await verifyPassword("", a)).toBe(false);
    expect(await verifyPassword("x".repeat(2000), a)).toBe(false);
    expect(await verifyPassword("correct horse battery", "garbage")).toBe(false);
  });

  it("compares secrets without short-circuiting on length", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});

describe("sessions", () => {
  const config = { path: PATH, hash: "scrypt:1024:8:1:c2FsdA:aGFzaA", secret: SECRET };

  it("are accepted only with a valid signature, before they expire", () => {
    const now = Date.UTC(2026, 11, 17, 12);
    const value = createSession(config, now);
    expect(verifySession(config, value, now + 1000)).toBe(true);
    expect(verifySession(config, value, now + 9 * 3600_000)).toBe(false); // expired
    const [exp, nonce, sig] = value.split(".");
    expect(verifySession(config, `${Number(exp) + 3600_000}.${nonce}.${sig}`, now)).toBe(false); // extended by hand
    expect(verifySession(config, `${exp}.${nonce}.${sig.slice(0, -2)}AA`, now)).toBe(false); // forged
    expect(verifySession(config, undefined, now)).toBe(false);
    expect(verifySession(config, "a.b", now)).toBe(false);
  });

  it("end when the password or the secret changes", () => {
    const now = Date.now();
    const value = createSession(config, now);
    expect(verifySession({ ...config, hash: "scrypt:1024:8:1:b3RoZXI:aGFzaA" }, value, now)).toBe(false);
    expect(verifySession({ ...config, secret: "t".repeat(40) }, value, now)).toBe(false);
  });
});

describe("sign-in throttling", () => {
  it("allows five failures per client in 15 minutes", () => {
    const t = Date.UTC(2026, 11, 17);
    for (let i = 0; i < 5; i++) {
      expect(mayAttempt("198.51.100.1", t)).toBe(true);
      recordFailure("198.51.100.1", t);
    }
    expect(mayAttempt("198.51.100.1", t)).toBe(false);
    expect(mayAttempt("198.51.100.2", t)).toBe(true); // others still may
    expect(mayAttempt("198.51.100.1", t + 16 * 60_000)).toBe(true);
  });

  it("closes for everyone after 30 failures in an hour", () => {
    const t = Date.UTC(2026, 11, 17);
    for (let i = 0; i < 30; i++) recordFailure(`203.0.113.${i}`, t);
    expect(mayAttempt("192.0.2.99", t)).toBe(false);
    expect(mayAttempt("192.0.2.99", t + 61 * 60_000)).toBe(true);
  });
});

describe("user agents", () => {
  it("read as browser, system and device", () => {
    expect(
      describeUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      ),
    ).toEqual({ browser: "Chrome 131", os: "macOS", device: "Desktop", bot: false });
    expect(
      describeUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
      ),
    ).toMatchObject({ browser: "Safari 18", os: "iOS 18", device: "Phone" });
    expect(
      describeUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"),
    ).toMatchObject({ browser: "Edge 131", os: "Windows" });
    expect(describeUserAgent("curl/8.7.1")).toMatchObject({ bot: true, device: "Bot" });
    expect(describeUserAgent(null)).toMatchObject({ browser: "—" });
  });
});

describe("scan stats", () => {
  it("list every stored scan with the browser that started it, and forget it with the scan", () => {
    const db = openDatabase(":memory:");
    const add = (host, ua, createdAt) => {
      const project = upsertProject(db, { host, rootUrl: `https://${host}/` });
      const scan = createScan(db, { projectId: project.id, requestedUrl: `https://${host}/`, limits: DEFAULT_LIMITS });
      recordScanRequest(db, scan.id, { userAgent: ua, country: "TR", city: "Istanbul", language: "tr-TR" });
      db.prepare("UPDATE scans SET created_at = ?, status = 'completed' WHERE id = ?").run(createdAt, scan.id);
      return scan.id;
    };
    const now = Date.UTC(2026, 11, 17, 12);
    const iso = (h) => new Date(now - h * 3600_000).toISOString();
    add("example.org", "Mozilla/5.0 (Macintosh) Chrome/131.0 Safari/537.36", iso(1));
    add("example.org", "Mozilla/5.0 (Macintosh) Chrome/131.0 Safari/537.36", iso(30));
    const old = add("old.example", "x".repeat(900), iso(24 * 9));

    const stats = scanStats({ db, nowMs: now });
    expect(stats.total).toBe(3);
    expect(stats.last24h).toBe(1);
    expect(stats.last7d).toBe(2);
    expect(stats.uniqueHosts).toBe(2);
    expect(stats.topHosts[0]).toEqual(["example.org", 2]);
    expect(stats.topBrowsers[0]).toEqual(["Chrome · macOS", 2]);
    expect(stats.topCountries).toEqual([["TR", 3]]);
    expect(stats.scans[0]).toMatchObject({ country: "TR", city: "Istanbul", language: "tr-TR" });
    expect(stats.days).toHaveLength(14);
    expect(stats.scans.find((s) => s.id === old).userAgent).toHaveLength(512); // capped

    // the public scan API never sees it
    expect(JSON.stringify(db.prepare("SELECT * FROM scans").all())).not.toContain("Chrome");

    // retention deletes the browser note with the scan
    purgeOldScans(db, { root: "/nonexistent-sw-test", retentionDays: 7, nowMs: now });
    expect(db.prepare("SELECT COUNT(*) AS n FROM scan_requests WHERE scan_id = ?").get(old).n).toBe(0);
    expect(scanStats({ db, nowMs: now }).total).toBe(2);
  });
});

describe("visitor details from a request", () => {
  const req = (headers) => ({ headers: new Headers(headers) });
  const full = {
    "user-agent": "Mozilla/5.0 (Macintosh) Chrome/131.0",
    "accept-language": "tr-TR,tr;q=0.9,en;q=0.8",
    referer: "https://siteworld.alpt.me/scan?x=secret#y",
    "cf-ipcountry": "tr",
    "cf-ipcity": Buffer.from("İstanbul", "utf8").toString("latin1"),
    "cf-region": "Istanbul",
    "cf-timezone": "Europe/Istanbul",
    "x-forwarded-for": "203.0.113.9",
  };

  it("takes location only behind Cloudflare, and never the address", () => {
    const info = requestInfo(req(full), "cloudflare");
    expect(info).toEqual({
      userAgent: "Mozilla/5.0 (Macintosh) Chrome/131.0",
      country: "TR",
      region: "Istanbul",
      city: "İstanbul",
      timezone: "Europe/Istanbul",
      language: "tr-TR",
      referrer: "siteworld.alpt.me/scan", // no query or fragment
    });
    expect(JSON.stringify(info)).not.toContain("203.0.113");
    // without Cloudflare in front, location headers could be forged: ignored
    expect(requestInfo(req(full), "forwarded")).toMatchObject({ country: null, city: null, region: null, timezone: null });
  });

  it("drops unknown countries and junk", () => {
    expect(requestInfo(req({ "cf-ipcountry": "XX" }), "cloudflare").country).toBeNull();
    expect(requestInfo(req({ "cf-ipcountry": "T1" }), "cloudflare").country).toBe("T1");
    expect(requestInfo(req({ referer: "not a url" }), "cloudflare").referrer).toBeNull();
    expect(requestInfo(req({}), "cloudflare")).toMatchObject({ userAgent: null, language: null });
  });
});
