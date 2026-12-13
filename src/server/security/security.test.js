/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startFixtureSite } from "../testing/fixture-site.js";

import { isPublicAddress } from "./ip.js";
import { safeFetch } from "./safe-fetch.js";
import { assertUrlAllowed, UnsafeUrlError } from "./ssrf.js";

describe("isPublicAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "198.18.0.1",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd00:ec2::254",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "64:ff9b::a00:1",
    "2001:db8::1",
    "ff02::1",
    "2002:a00:1::1",
    "not-an-ip",
  ])("refuses %s", (ip) => expect(isPublicAddress(ip)).toBe(false));

  it.each(["93.184.215.14", "8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"])(
    "allows %s",
    (ip) => expect(isPublicAddress(ip)).toBe(true),
  );
});

describe("assertUrlAllowed", () => {
  it.each([
    ["ftp://example.com/", /http and https/],
    ["http://user:pw@example.com/", /credentials/],
    ["http://example.com:8080/", /Port 8080/],
    ["http://127.0.0.1/", /private/],
    ["http://[::1]/", /private/],
    ["http://169.254.169.254/latest/meta-data", /private/],
  ])("refuses %s", (url, message) => expect(() => assertUrlAllowed(url)).toThrow(message));

  it("accepts a normal public URL", () => {
    expect(assertUrlAllowed("https://example.com/path").hostname).toBe("example.com");
  });
});

describe("safeFetch", () => {
  let site;
  beforeAll(async () => {
    site = await startFixtureSite();
  });
  afterAll(() => site.close());

  it("refuses loopback hostnames under the production guard (checked at DNS time)", async () => {
    await expect(
      safeFetch(`http://localhost:${site.port}/`, {
        guard: { ...site.guard, isAllowedAddress: isPublicAddress },
      }),
    ).rejects.toSatisfy(
      (e) =>
        e instanceof UnsafeUrlError ||
        e?.cause instanceof UnsafeUrlError ||
        /private|reserved/.test(String(e?.message ?? e?.cause?.message)),
    );
  });

  it("fetches, records redirects and timing", async () => {
    const res = await safeFetch(`${site.origin}/old`, { guard: site.guard });
    expect(res.status).toBe(200);
    expect(res.finalUrl).toBe(`${site.origin}/blog/post-2`);
    expect(res.redirectChain).toEqual([{ url: `${site.origin}/old`, status: 301 }]);
    expect(res.totalMs).toBeGreaterThanOrEqual(0);
  });

  it("re-validates every redirect target (no redirect into a private network)", async () => {
    await expect(safeFetch(`${site.origin}/escape`, { guard: site.guard })).rejects.toThrow(
      /private or reserved/,
    );
  });

  it("caps the response size", async () => {
    const res = await safeFetch(`${site.origin}/`, { guard: site.guard, maxBytes: 100 });
    expect(res.truncated).toBe(true);
    expect(res.body.length).toBeLessThanOrEqual(100);
  });
});
