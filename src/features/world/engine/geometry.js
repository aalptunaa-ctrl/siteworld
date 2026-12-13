/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * 2D oriented-rectangle helpers on the ground plane (x, z). Used by the
 * street layout to keep houses and districts apart, by tests, and by walk
 * mode for collisions.
 */

/** Corners of a rectangle centered at (x, z), size (w, d), rotated by `rotationY`. */
export function rectCorners(x, z, w, d, rotationY) {
  // Local +z maps to (sin r, cos r); local +x maps to (cos r, -sin r).
  const c = Math.cos(rotationY);
  const s = Math.sin(rotationY);
  const hw = w / 2;
  const hd = d / 2;
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([lx, lz]) => [x + lx * c + lz * s, z - lx * s + lz * c]);
}

/** Separating-axis test for two convex polygons; `margin` grows the gap required. */
export function polygonsOverlap(a, b, margin = 0) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const [x1, z1] = poly[i];
      const [x2, z2] = poly[(i + 1) % poly.length];
      const nx = z2 - z1;
      const nz = x1 - x2;
      const len = Math.hypot(nx, nz) || 1;
      const ax = nx / len;
      const az = nz / len;
      const [minA, maxA] = project(a, ax, az);
      const [minB, maxB] = project(b, ax, az);
      if (maxA + margin <= minB || maxB + margin <= minA) return false;
    }
  }
  return true;
}

function project(poly, ax, az) {
  let min = Infinity;
  let max = -Infinity;
  for (const [x, z] of poly) {
    const p = x * ax + z * az;
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return [min, max];
}

/** Does a convex polygon come within `radius` of (cx, cz)? */
export function polygonNearCircle(poly, cx, cz, radius) {
  let inside = true;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    const cross = (x2 - x1) * (cz - z1) - (z2 - z1) * (cx - x1);
    if (cross < 0) inside = false;
    best = Math.min(best, distanceToSegment(cx, cz, x1, z1, x2, z2));
  }
  return inside || best < radius;
}

export function distanceToSegment(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / len2));
  return Math.hypot(px - (x1 + dx * t), pz - (z1 + dz * t));
}

/**
 * Push a circle (player) out of a rotated rectangle. Returns the corrected
 * position, or null when there is no contact.
 */
export function pushOutOfRect(px, pz, radius, rect) {
  const c = Math.cos(rect.rotationY);
  const s = Math.sin(rect.rotationY);
  const dx = px - rect.x;
  const dz = pz - rect.z;
  // World → local (inverse of rectCorners' rotation).
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const hw = rect.w / 2;
  const hd = rect.d / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cz = Math.max(-hd, Math.min(hd, lz));
  let ox = lx - cx;
  let oz = lz - cz;
  let dist = Math.hypot(ox, oz);
  if (dist >= radius) return null;
  if (dist < 1e-6) {
    // Center inside: leave through the nearest face.
    const exits = [hw - lx, lx + hw, hd - lz, lz + hd];
    const i = exits.indexOf(Math.min(...exits));
    ox = i === 0 ? 1 : i === 1 ? -1 : 0;
    oz = i === 2 ? 1 : i === 3 ? -1 : 0;
    const nlx = i < 2 ? (i === 0 ? hw : -hw) + ox * radius : lx;
    const nlz = i >= 2 ? (i === 2 ? hd : -hd) + oz * radius : lz;
    return [rect.x + nlx * c + nlz * s, rect.z - nlx * s + nlz * c];
  }
  const k = radius / dist;
  const nlx = cx + ox * k;
  const nlz = cz + oz * k;
  return [rect.x + nlx * c + nlz * s, rect.z - nlx * s + nlz * c];
}
