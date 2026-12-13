/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Routes between houses that follow the street network: door → sidewalk →
 * street centerline → junctions → (around the plaza) → … → the other door.
 * Used to draw navigation links as paths along real streets.
 */

const ROUTE_Y = 0.09;
const STEP = 1.4;

/**
 * @param {{ placements: Map<string, any>, streets: any[], plaza: { routeRadius: number } }} layout
 * @param {Map<string, [number, number]>} doorPoints Sidewalk point in front of each door, by page id.
 */
export function createStreetRouter(layout, doorPoints) {
  const streetsById = new Map(layout.streets.map((s) => [s.id, s]));
  const rr = layout.plaza.routeRadius;

  const chain = (pageId) => {
    const p = layout.placements.get(pageId);
    const levels = [{ street: p.streetId, point: p.anchor, via: [] }];
    let s = p.streetId;
    for (let guard = 0; s !== "plaza" && guard < 20; guard++) {
      const st = streetsById.get(s);
      const parent = st.parentStreetId;
      levels.push(
        parent === "plaza"
          ? { street: "plaza", point: st.junction, via: [st.start] }
          : { street: parent, point: st.start, via: [] },
      );
      s = parent;
    }
    return levels;
  };

  return function route(fromId, toId) {
    const a = chain(fromId);
    const b = chain(toId);
    const bStreets = b.map((l) => l.street);
    let i = a.findIndex((l) => bStreets.includes(l.street));
    if (i < 0) i = a.length - 1;
    const j = bStreets.indexOf(a[i].street);

    const pts = [doorPoints.get(fromId), a[0].point];
    for (let k = 1; k <= i; k++) pts.push(...a[k].via, a[k].point);
    if (a[i].street === "plaza") pts.push(...plazaArc(a[i].point, b[j].point, rr));
    pts.push(b[j].point);
    for (let k = j; k >= 1; k--) pts.push(...[...b[k].via].reverse(), b[k - 1].point);
    pts.push(doorPoints.get(toId));
    return densify(dedupe(pts));
  };
}

function plazaArc(p, q, r) {
  let a0 = Math.atan2(p[1], p[0]);
  let a1 = Math.atan2(q[1], q[0]);
  let delta = a1 - a0;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.15));
  const out = [];
  for (let s = 1; s < steps; s++) {
    const a = a0 + (delta * s) / steps;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

function dedupe(points) {
  const out = [];
  for (const p of points) {
    const last = out.at(-1);
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.05) out.push(p);
  }
  return out;
}

function densify(points) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i > 0) {
      const q = points[i - 1];
      const n = Math.floor(Math.hypot(p[0] - q[0], p[1] - q[1]) / STEP);
      for (let s = 1; s <= n; s++) {
        const t = s / (n + 1);
        out.push([round(q[0] + (p[0] - q[0]) * t), ROUTE_Y, round(q[1] + (p[1] - q[1]) * t)]);
      }
    }
    out.push([round(p[0]), ROUTE_Y, round(p[1])]);
  }
  return out;
}

const round = (v) => Math.round(v * 1000) / 1000;
