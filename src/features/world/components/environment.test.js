/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { CYCLE_SECONDS, cycleDaylight } from "./environment.jsx";

describe("day–night cycle", () => {
  it("starts at noon, is dark at midnight and comes back", () => {
    expect(cycleDaylight(0)).toBe(1);
    expect(cycleDaylight(CYCLE_SECONDS / 2)).toBe(0);
    expect(cycleDaylight(CYCLE_SECONDS)).toBe(1);
    const dusk = cycleDaylight(CYCLE_SECONDS / 4);
    expect(dusk).toBeGreaterThan(0.3);
    expect(dusk).toBeLessThan(0.7);
  });
});
