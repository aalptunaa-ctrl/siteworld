/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { recommendQuality } from "./capabilities.js";

const desktop = {
  webgl: "webgl2",
  cpuCores: 8,
  memoryGb: 8,
  devicePixelRatio: 2,
  isCoarsePointer: false,
  prefersReducedMotion: false,
  isSoftwareRenderer: false,
};

describe("recommendQuality", () => {
  it("reports unsupported without WebGL so the 2D fallback is used", () => {
    expect(recommendQuality({ ...desktop, webgl: "none" })).toBe("unsupported");
  });

  it("uses low quality on software renderers", () => {
    expect(recommendQuality({ ...desktop, cpuCores: 16, isSoftwareRenderer: true })).toBe("low");
  });

  it("scales desktop quality with hardware", () => {
    expect(recommendQuality({ ...desktop, cpuCores: 2 })).toBe("low");
    expect(recommendQuality({ ...desktop, cpuCores: 4 })).toBe("medium");
    expect(recommendQuality(desktop)).toBe("high");
    expect(recommendQuality({ ...desktop, cpuCores: 16, memoryGb: 16 })).toBe("ultra");
  });

  it("never picks above medium on touch devices", () => {
    expect(recommendQuality({ ...desktop, isCoarsePointer: true, cpuCores: 16, memoryGb: 12 })).toBe(
      "medium",
    );
    expect(recommendQuality({ ...desktop, isCoarsePointer: true, cpuCores: 6, memoryGb: 4 })).toBe("low");
  });

  it("falls back to medium when the browser hides hardware info", () => {
    expect(recommendQuality({ ...desktop, cpuCores: null, memoryGb: null })).toBe("medium");
  });

  it("treats WebGL1 as unsupported because three.js needs WebGL 2", () => {
    expect(recommendQuality({ ...desktop, webgl: "webgl1", cpuCores: 16, memoryGb: 16 })).toBe("unsupported");
  });
});
