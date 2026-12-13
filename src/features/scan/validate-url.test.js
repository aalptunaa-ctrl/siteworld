/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { validateWebsiteUrl } from "./validate-url.js";

describe("validateWebsiteUrl", () => {
  it("accepts bare domains and normalizes them", () => {
    expect(validateWebsiteUrl("Example.com/Docs/")).toEqual({ ok: true, url: "https://example.com/Docs" });
    expect(validateWebsiteUrl("  http://example.org  ")).toEqual({ ok: true, url: "http://example.org/" });
  });

  it.each([
    ["", "Enter a website address."],
    ["ftp://example.com", "Only http"],
    ["javascript:alert(1)", "doesn't look like"],
    ["localhost:3000", "public domain"],
    ["http://127.0.0.1/", "public domain"],
    ["http://[::1]/", "public domain"],
    ["http://169.254.169.254/latest", "public domain"],
    ["intranet", "full domain"],
    ["https://user:pw@example.com", "username or password"],
  ])("rejects %s", (input, message) => {
    const result = validateWebsiteUrl(input);
    expect(result.ok).toBe(false);
    expect(result.error).toContain(message);
  });
});
