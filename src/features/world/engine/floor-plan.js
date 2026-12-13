/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Building plan of one page: floors from its real content sections, rooms
 * from the content groups inside them, and a placed display for every item.
 * Pure and deterministic — the same content model always gives the same
 * building. Nothing is added that the page doesn't contain: a page with three
 * meaningful sections gets three floors.
 *
 * Local frame per floor: rooms in a row along +x from the circulation core
 * (elevator + stairs) at x = 0; the corridor runs along the front (+z).
 */

export const FLOOR_H = 4.4;
export const HERO_FLOOR_H = 5.6;
export const ROOM_D = 9;
export const CORE_W = 4.5;
export const CORRIDOR_D = 2.4;
export const WALL_H = 3.4;
const MAX_FLOORS = 12;
const CARDS_PER_ROOM = 6;
const TEXT_PER_ROOM = 8;
const GAP = 0.35;
const MARGIN = 0.6;

/** What a section type becomes, and its English label (translated in the UI). */
export const sectionKinds = {
  navigation: { room: "lobby", label: "Entrance & navigation" },
  hero: { room: "hall", label: "Hero" },
  products: { room: "showroom", label: "Products" },
  pricing: { room: "pricing", label: "Pricing" },
  cards: { room: "exhibition", label: "Features" },
  article: { room: "reading", label: "Article" },
  content: { room: "reading", label: "Content" },
  gallery: { room: "gallery", label: "Gallery" },
  logos: { room: "gallery", label: "Logos" },
  stats: { room: "data", label: "Statistics" },
  testimonials: { room: "quotes", label: "Testimonials" },
  faq: { room: "faq", label: "FAQ" },
  contact: { room: "contact", label: "Contact" },
  form: { room: "contact", label: "Form" },
  video: { room: "cinema", label: "Video" },
  table: { room: "data", label: "Table" },
  cta: { room: "cta", label: "Call to action" },
  footer: { room: "directory", label: "Footer & site information" },
};

/**
 * Structure-only model for pages without extracted content (demo sites, or
 * before extraction): the crawler's sections with their counts, no text.
 * @param {import("@/types/graph.js").PageNode} node
 */
export function structureModel(node) {
  const sections = (node.sections ?? []).map((s, i) => ({
    id: `s${i}`,
    order: i,
    type: s.kind === "header" ? "navigation" : s.kind === "footer" ? "footer" : i === 1 ? "hero" : "content",
    title: s.kind === "content" ? s.heading : null,
    counts: { words: s.wordCount ?? 0, images: s.imageCount ?? 0, links: s.linkIds?.length ?? 0 },
    linkIds: s.linkIds ?? [],
    items: [],
    findingIds: [],
  }));
  return { version: 0, structureOnly: true, url: node.url, title: node.title, theme: null, sections };
}

/** Group sections into floors. */
export function planFloors(model) {
  const sections = model.sections.filter((s) => s.items.length > 0 || s.counts);
  // Only generic blocks merge; a short FAQ, gallery or contact block is still its own floor.
  const small = (s) =>
    !s.counts &&
    (s.type === "cta" || s.type === "content") &&
    s.items.length <= 2 &&
    !s.items.some((i) => ["form", "card", "video", "table"].includes(i.type)) &&
    words(s) < 40;
  const floors = [];
  let i = 0;
  // Ground floor: the entrance — navigation plus the hero, as on the page.
  const ground = [];
  while (
    i < sections.length &&
    ground.length < 2 &&
    (sections[i].type === "navigation" || sections[i].type === "hero")
  ) {
    if (ground.some((g) => g.type === sections[i].type)) break;
    ground.push(sections[i++]);
  }
  if (ground.length) floors.push(ground);
  const rest = sections.slice(i);
  const footer = rest.at(-1)?.type === "footer" ? rest.pop() : null;
  for (const s of rest) {
    const last = floors.at(-1);
    // Small blocks (a lone sentence, a single button) join the floor above instead of getting their own.
    if (small(s) && last && last !== floors[0]) last.push(s);
    else floors.push([s]);
  }
  if (footer) floors.push([footer]);
  // Very long pages: merge the two smallest neighbouring floors until it fits.
  while (floors.length > MAX_FLOORS) {
    let best = 1;
    let bestSize = Infinity;
    for (let k = 1; k < floors.length - 2; k++) {
      const size =
        floors[k].reduce((n, s) => n + s.items.length, 0) +
        floors[k + 1].reduce((n, s) => n + s.items.length, 0);
      if (size < bestSize) [best, bestSize] = [k, size];
    }
    floors.splice(best, 2, [...floors[best], ...floors[best + 1]]);
  }
  return floors;
}

function words(section) {
  return section.items
    .filter((i) => i.type === "text" || i.type === "quote")
    .reduce((n, i) => n + i.text.split(/\s+/).length, 0);
}

/** Split one section's items into rooms by real content grouping. */
/**
 * The section's screenshot (taken during extraction) as a displayable item:
 * the section "as on the website", hung in the first room of the section.
 */
export function screenshotItem(section) {
  if (!section.screenshot) return null;
  return {
    id: `${section.id}.shot`,
    order: -1,
    type: "screenshot",
    artifact: section.screenshot,
    width: section.rect?.w ?? null,
    height: section.rect ? Math.min(section.rect.h, 1600) : null,
    findingIds: [],
  };
}

export function planRooms(section) {
  const rooms = planRoomsOf(section);
  const shot = screenshotItem(section);
  if (shot && rooms.length) rooms[0].items = [shot, ...rooms[0].items];
  return rooms;
}

function planRoomsOf(section) {
  const kind = sectionKinds[section.type] ?? sectionKinds.content;
  if (section.counts)
    return [
      { type: kind.room, title: section.title, sectionId: section.id, items: [], counts: section.counts },
    ];
  const items = section.items;
  const cards = items.filter((i) => i.type === "card");
  const rooms = [];
  const room = (type, list, title = null) =>
    list.length && rooms.push({ type, title, sectionId: section.id, items: list });

  if (cards.length) {
    const intro = items.filter((i) => i.type !== "card" && i.order < cards[0].order);
    const after = items.filter((i) => i.type !== "card" && i.order > cards[0].order);
    room(section.type === "navigation" ? "lobby" : "intro", intro, section.title);
    for (let k = 0; k < cards.length; k += CARDS_PER_ROOM)
      room(kind.room, cards.slice(k, k + CARDS_PER_ROOM));
    room("intro", after);
    return rooms;
  }
  if (kind.room === "reading") {
    // Chapters at sub-headings; long runs of text continue in the next room.
    let current = [];
    let title = section.title;
    const flush = () => {
      room("reading", current, title);
      current = [];
    };
    for (const it of items) {
      if (it.type === "heading" && it.level >= 3 && current.some((c) => c.type !== "heading")) {
        flush();
        title = it.text;
      }
      current.push(it);
      if (current.filter((c) => c.type === "text" || c.type === "list").length >= TEXT_PER_ROOM) flush();
    }
    flush();
    return rooms;
  }
  if (kind.room === "faq") {
    const intro = items.filter((i) => i.type !== "faq");
    const faqs = items.filter((i) => i.type === "faq");
    room("intro", intro, section.title);
    for (let k = 0; k < faqs.length; k += 8) room("faq", faqs.slice(k, k + 8));
    return rooms;
  }
  room(kind.room, items, section.title);
  return rooms;
}

// ── Display sizing ───────────────────────────────────────────────────────────

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Display for one item: what it is shown as, its size, and where it stands. */
export function displayFor(item) {
  switch (item.type) {
    case "screenshot":
      return { kind: "screenshot", w: 4.4, h: 2.75, place: "wall" };
    case "heading":
      return { kind: "title", w: 3, h: item.level <= 2 ? 0.5 : 0.4, place: "wall" };
    case "text": {
      const lines = Math.ceil(item.text.length / 60);
      return { kind: "text", w: 2.8, h: clamp(0.5 + lines * 0.17, 0.7, 2.6), place: "wall" };
    }
    case "quote":
      return { kind: "quote", w: 2.6, h: clamp(0.8 + item.text.length / 260, 1, 2.2), place: "wall" };
    case "list":
      return { kind: "list", w: 2.8, h: clamp(0.4 + item.items.length * 0.22, 0.7, 2.6), place: "wall" };
    case "table":
      return {
        kind: "table",
        w: 3.4,
        h: clamp(0.5 + (item.rows.length + 1) * 0.22, 0.9, 2.6),
        place: "wall",
      };
    case "image": {
      if (item.role === "logo") return { kind: "logo", w: 1.6, h: 0.7, place: "wall" };
      const ratio = item.width && item.height ? item.width / item.height : 4 / 3;
      const big = item.role === "background";
      const maxW = big ? 6 : 3.2;
      const maxH = big ? 3 : 2.4;
      let w = maxW;
      let h = w / ratio;
      if (h > maxH) [h, w] = [maxH, maxH * ratio];
      return { kind: "image", w: clamp(w, 0.8, maxW), h: clamp(h, 0.6, maxH), place: "wall" };
    }
    case "video":
      return { kind: "video", w: 3.6, h: 2.1, place: "wall" };
    case "faq":
      return { kind: "faq", w: 2.4, h: 0.9, place: "wall" };
    case "link":
      return { kind: "door", w: 1.1, h: 2.2, place: "wall" };
    case "card":
      return { kind: item.product ? "product" : "card", w: 1.8, h: 2.4, place: "floor" };
    case "stat":
      return { kind: "stat", w: 1.3, h: 1.6, place: "floor" };
    case "form":
      return { kind: "form", w: 2.4, h: 1.6, place: "floor" };
    case "button":
      return { kind: "cta", w: 1.5, h: 1.3, place: "floor" };
    default:
      return { kind: "text", w: 2.4, h: 1, place: "wall" };
  }
}

/**
 * Place a room's displays: wall displays along the back wall, then the side
 * walls; floor displays (products, stats, kiosks) in a grid in the middle.
 * Room width grows until everything fits — never overlapping.
 */
export function layoutRoom(room) {
  const displays = room.items.map((it) => ({ itemId: it.id, ...displayFor(it) }));
  const wall = displays.filter((d) => d.place === "wall");
  const floor = displays.filter((d) => d.place === "floor");
  // Wall run: back wall first, then the left and right walls (their front
  // part stays free as the doorway from the corridor).
  const sideLen = ROOM_D - MARGIN - 1.8;
  const wallNeed = wall.reduce((n, d) => n + d.w + GAP, 0);
  const cols = (width) => Math.max(1, Math.floor((width - 2 * MARGIN - 0.6) / 2.4));
  let W = 7;
  while ((wallNeed > W - 2 * MARGIN + 2 * sideLen || Math.ceil(floor.length / cols(W)) > 2) && W < 60) W += 1;

  const placed = [];
  let run = 0; // position along the wall run
  const backLen = W - 2 * MARGIN;
  for (const d of wall) {
    const y = Math.min(WALL_H - d.h / 2 - 0.15, Math.max(d.h / 2 + 0.45, 1.65));
    if (run + d.w <= backLen) {
      placed.push({
        ...d,
        position: [-W / 2 + MARGIN + run + d.w / 2, y, -ROOM_D / 2 + 0.08],
        rotationY: 0,
        wall: "back",
      });
      run += d.w + GAP;
      continue;
    }
    // Side walls: left then right, from the back corner toward the corridor.
    const sideRun = Math.max(0, run - backLen);
    let s = "left";
    let along = sideRun;
    if (sideRun + d.w > sideLen) {
      s = "right";
      along = Math.max(sideRun, sideLen) - sideLen;
    }
    if (along + d.w > sideLen) continue; // only past the width cap; still listed in the room panel
    placed.push({
      ...d,
      position: [s === "left" ? -W / 2 + 0.08 : W / 2 - 0.08, y, -ROOM_D / 2 + MARGIN + along + d.w / 2],
      rotationY: s === "left" ? Math.PI / 2 : -Math.PI / 2,
      wall: s,
    });
    run = backLen + (s === "left" ? along : sideLen + along) + d.w + GAP;
  }
  // Floor grid.
  const n = cols(W);
  floor.forEach((d, k) => {
    const c = k % n;
    const r = Math.floor(k / n);
    const span = (Math.min(n, floor.length) - 1) * 2.4;
    placed.push({
      ...d,
      position: [-span / 2 + c * 2.4, d.h / 2, -0.8 + r * 2.6],
      rotationY: 0,
      wall: "floor",
    });
  });
  return { width: W, depth: ROOM_D, displays: placed };
}

/**
 * The whole building.
 * @returns {{ floors: { index: number, name: string, sectionIds: string[], type: string,
 *   y: number, height: number, width: number, rooms: object[] }[], width: number, height: number, structureOnly: boolean }}
 */
export function planBuilding(model) {
  const groups = planFloors(model);
  let y = 0;
  let maxWidth = CORE_W;
  const floors = groups.map((sections, index) => {
    const rooms = sections.flatMap(planRooms);
    // Rooms continuing one content group are numbered (Showroom 1/2, 2/2).
    const groups = new Map();
    for (const r of rooms) {
      const key = `${r.sectionId}|${r.type}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
    for (const list of groups.values())
      if (list.length > 1) list.forEach((r, k) => (r.part = { index: k + 1, of: list.length }));
    let x = CORE_W;
    const placedRooms = rooms.map((r, k) => {
      const layout = r.counts ? { width: 8, depth: ROOM_D, displays: [] } : layoutRoom(r);
      const out = {
        id: `f${index}.r${k}`,
        ...r,
        x: x + layout.width / 2,
        width: layout.width,
        depth: layout.depth,
        displays: layout.displays,
      };
      x += layout.width + 0.3;
      return out;
    });
    const first = sections[0];
    const isHero = sections.some((s) => s.type === "hero");
    const height = isHero ? HERO_FLOOR_H : FLOOR_H;
    const floor = {
      id: `f${index}`,
      index,
      type: first.type,
      name: first.title ?? null,
      label: (sectionKinds[first.type] ?? sectionKinds.content).label,
      sectionIds: sections.map((s) => s.id),
      y,
      height,
      width: x,
      rooms: placedRooms,
      itemCount: sections.reduce((n, s) => n + s.items.length, 0),
    };
    y += height;
    maxWidth = Math.max(maxWidth, x);
    return floor;
  });
  return {
    floors,
    width: maxWidth,
    height: y,
    depth: ROOM_D + CORRIDOR_D,
    structureOnly: Boolean(model.structureOnly),
  };
}

/** Every item of the model by id (for the inspector and analysis markers). */
export function itemIndex(model) {
  const map = new Map();
  for (const s of model.sections) {
    const shot = screenshotItem(s);
    if (shot) map.set(shot.id, { item: shot, section: s });
    for (const it of s.items) map.set(it.id, { item: it, section: s });
  }
  return map;
}

/** What a room holds, counted from its real items (for the plaque and the room card). */
export function roomStats(room) {
  const stats = {
    words: 0,
    images: 0,
    products: 0,
    cards: 0,
    links: 0,
    forms: 0,
    faqs: 0,
    stats: 0,
    videos: 0,
    findings: 0,
  };
  for (const it of room.items) {
    stats.findings += it.findingIds?.length ?? 0;
    if (it.type === "text" || it.type === "quote") stats.words += it.text.split(/\s+/).length;
    if (it.type === "list") stats.words += it.items.join(" ").split(/\s+/).length;
    if (it.type === "image") stats.images++;
    if (it.type === "card") {
      if (it.product) stats.products++;
      else stats.cards++;
      if (it.image) stats.images++;
      if (it.href) stats.links++;
    }
    if (it.type === "link" || it.type === "button") stats.links++;
    if (it.type === "form") stats.forms++;
    if (it.type === "faq") stats.faqs++;
    if (it.type === "stat") stats.stats++;
    if (it.type === "video") stats.videos++;
  }
  return stats;
}
