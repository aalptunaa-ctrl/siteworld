/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { parsePublicEnv } from "./env.js";
import { AppError, toAppError } from "./errors.js";
import { clamp, cn, shortUrl } from "./utils.js";

describe("cn", () => {
  it("resolves conflicting Tailwind classes in favour of the last one", () => {
    expect(cn("px-2 text-sm", false && "hidden", "px-4")).toBe("text-sm px-4");
  });
});

describe("clamp", () => {
  it("bounds values", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });
});

describe("shortUrl", () => {
  it("drops protocol and a bare root path", () => {
    expect(shortUrl("https://example.com/")).toBe("example.com");
    expect(shortUrl("https://example.com/docs/intro")).toBe("example.com/docs/intro");
  });

  it("truncates long URLs in the middle", () => {
    const result = shortUrl(`https://example.com/${"a".repeat(80)}/end`, 30);
    expect(result).toHaveLength(30);
    expect(result).toContain("…");
    expect(result.endsWith("end")).toBe(true);
  });

  it("passes through strings that aren't absolute URLs", () => {
    expect(shortUrl("/relative/path")).toBe("/relative/path");
  });
});

describe("toAppError", () => {
  it("keeps AppErrors as they are", () => {
    const error = new AppError("forbidden", "No");
    expect(toAppError(error)).toBe(error);
  });

  it("treats TypeError as a network failure and keeps the cause", () => {
    const cause = new TypeError("fetch failed");
    const error = toAppError(cause);
    expect(error.code).toBe("network_error");
    expect(error.cause).toBe(cause);
  });

  it("wraps unknown values as internal errors", () => {
    expect(toAppError("boom").code).toBe("internal_error");
  });
});

describe("parsePublicEnv", () => {
  it("applies defaults when variables are missing", () => {
    expect(parsePublicEnv({})).toEqual({
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      NEXT_PUBLIC_API_BASE_URL: "/api",
    });
  });

  it("rejects an invalid site URL", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SITE_URL: "not a url" })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it("rejects an API base that is neither a path nor an http(s) URL", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: "ftp://x" })).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
  });
});
