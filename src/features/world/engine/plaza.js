/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Where the square's fountain and flags go. In the town that is the central
 * plaza, on the side furthest from every avenue mouth and the town hall's
 * door; in the metropolis it is the park nearest the centre (whose middle
 * tree makes way for the fountain). Pure: same world, same spot.
 *
 * `facing` is the Y rotation that turns a flag's front (+z) toward the square.
 * @returns {{ fountain: [number, number], flags: { at: [number, number], facing: number }[], parkIndex: number | null } | null}
 */
export function squareSpot(world, rootDoorFacing = null) {
  if (world.plaza) {
    const { radius } = world.plaza;
    const avoid = (world.streets ?? [])
      .filter((s) => s.parentStreetId === "plaza" && s.junction)
      .map((s) => Math.atan2(s.junction[1], s.junction[0]));
    // Near the town hall's door (where walks start), but not in front of it.
    const door = rootDoorFacing ? Math.atan2(rootDoorFacing[1], rootDoorFacing[0]) : null;
    if (door !== null) avoid.push(door);
    let best = 0;
    let bestScore = -Infinity;
    for (let k = 0; k < 144; k++) {
      const a = (k / 144) * Math.PI * 2;
      const gap = Math.min(Math.PI, ...avoid.map((b) => angleBetween(a, b)));
      const score = gap - (door === null ? 0 : Math.max(0, angleBetween(a, door) - 1.4) * 3);
      if (score > bestScore + 1e-9) {
        best = a;
        bestScore = score;
      }
    }
    const r = radius - 1.25;
    const at = (a, rr = r) => [round(Math.cos(a) * rr), round(Math.sin(a) * rr)];
    const step = 1.15 / radius;
    const flagBase = best + 2.4 / radius;
    // Flags stand side by side along the edge, facing into the plaza.
    const facing = Math.atan2(-Math.cos(best), -Math.sin(best));
    return {
      fountain: at(best),
      flags: [0, 1, 2].map((i) => ({ at: at(flagBase + i * step, radius - 0.55), facing })),
      parkIndex: null,
    };
  }
  const parks = world.parks ?? [];
  if (parks.length === 0) return null;
  let parkIndex = 0;
  parks.forEach((p, i) => {
    if (Math.hypot(...p.center) < Math.hypot(...parks[parkIndex].center)) parkIndex = i;
  });
  const { center, size } = parks[parkIndex];
  const edge = size / 2 - 1.7;
  return {
    fountain: [center[0], center[1]],
    flags: [-1, 0, 1].map((i) => ({ at: [center[0] + i * 2.35, center[1] + edge], facing: Math.PI })),
    parkIndex,
  };
}

function angleBetween(a, b) {
  let d = Math.abs(a - b) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d;
}

const round = (v) => Math.round(v * 1000) / 1000;
