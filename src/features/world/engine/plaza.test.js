/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { squareSpot } from "./plaza.js";

describe("the square", () => {
  it("puts the fountain on the plaza, clear of the avenue mouths, near the town hall door", () => {
    const world = {
      plaza: { radius: 12, routeRadius: 9 },
      streets: [0, Math.PI / 2, Math.PI].map((a, i) => ({
        id: `s${i}`,
        parentStreetId: "plaza",
        junction: [Math.cos(a) * 9, Math.sin(a) * 9],
      })),
    };
    const spot = squareSpot(world, [0, -1]); // door faces -z
    const [x, z] = spot.fountain;
    expect(Math.hypot(x, z)).toBeCloseTo(12 - 1.25, 2);
    const a = Math.atan2(z, x);
    for (const b of [0, Math.PI / 2, Math.PI])
      expect(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))).toBeGreaterThan(0.3);
    expect(z).toBeLessThan(0); // on the door's side
    expect(spot.flags).toHaveLength(3);
    expect(squareSpot(world, [0, -1])).toEqual(spot); // deterministic
  });

  it("uses the park nearest the centre in the metropolis, and nothing without one", () => {
    const world = {
      parks: [
        { center: [40, 40], size: 16 },
        { center: [-20, 0], size: 16 },
      ],
    };
    const spot = squareSpot(world);
    expect(spot.parkIndex).toBe(1);
    expect(spot.fountain).toEqual([-20, 0]);
    expect(squareSpot({ parks: [] })).toBeNull();
  });
});
