/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it } from "vitest";

import { makeTrack, planWalkers, stepWalker } from "./pedestrians.js";

const straight = (id, extra = {}) => ({
  id,
  kind: "street",
  isBroken: false,
  path: Array.from({ length: 11 }, (_, i) => [i * 2, 0.09, 0]),
  ...extra,
});

describe("pedestrians", () => {
  it("walk only ground streets, more on busier links, within the cap", () => {
    const world = {
      roads: [
        straight("r:a", {}),
        straight("r:b"),
        {
          id: "r:arc",
          kind: "arc",
          path: [
            [0, 5, 0],
            [10, 8, 0],
            [20, 5, 0],
          ],
        },
      ],
    };
    const walkers = planWalkers(world, { max: 100, weightOf: (r) => (r.id === "r:a" ? 1 : 0) });
    expect(walkers).toHaveLength(3 + 1); // busy road: 3, quiet road: 1, arc: none
    expect(planWalkers(world, { max: 2 })).toHaveLength(2);
    expect(planWalkers(world, { max: 0 })).toEqual([]);
    // deterministic
    const again = planWalkers(world, { max: 100, weightOf: (r) => (r.id === "r:a" ? 1 : 0) });
    expect(again.map((w) => w.s)).toEqual(walkers.map((w) => w.s));
  });

  it("keep to their side of the street and turn back at the ends", () => {
    const [w] = planWalkers({ roads: [straight("r:x")] }, { max: 1 });
    w.s = 10;
    w.dir = 1;
    w.lat = w.lane;
    for (let i = 0; i < 10; i++) stepWalker(w, 0.05);
    const side = Math.sign(w.z);
    expect(Math.abs(w.z)).toBeGreaterThan(0.5);
    let steps = 0;
    while (w.dir === 1 && steps++ < 1000) stepWalker(w, 0.05); // reaches the door, pauses, turns
    expect(w.dir).toBe(-1);
    for (let i = 0; i < 80; i++) stepWalker(w, 0.05);
    expect(w.dir).toBe(-1);
    expect(Math.sign(w.z)).toBe(-side); // the other side, going the other way
    expect(w.x).toBeGreaterThanOrEqual(0);
    expect(w.x).toBeLessThanOrEqual(20);
  });

  it("stop at the barrier of a broken link", () => {
    const [w] = planWalkers(
      { roads: [straight("r:x", { isBroken: true })] },
      { max: 1, brokenEnd: () => "end" },
    );
    let far = 0;
    for (let i = 0; i < 2000; i++) {
      stepWalker(w, 0.05);
      far = Math.max(far, w.s);
    }
    expect(far).toBeLessThanOrEqual(16 + 1e-9); // 80% of a 20-unit street
  });

  it("measure a path", () => {
    const t = makeTrack([
      [0, 0, 0],
      [3, 0, 4],
    ]);
    expect(t.length).toBe(5);
    expect(t.normals).toHaveLength(2);
  });
});
