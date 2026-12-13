/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { saveArtifact } from "../artifacts/store.js";
import { newGuardedPage } from "../analysis/browser-audits.js";

import { contentScript } from "./content-script.js";

export const CONTENT_MODEL_VERSION = 1;
const MAX_SECTION_SHOTS = 16;

/**
 * Open one page in the guarded browser (every request passes the SSRF
 * guard), let lazy content load, and read the rendered DOM into a content
 * model: theme, sections in page order, items in reading order. Findings'
 * selectors are resolved in the same DOM, so analysis markers point at the
 * element they are about. Each section also gets a screenshot, used as the
 * fallback view and as "see it as on the website".
 *
 * @param {{ id: string, selector: string }[]} targets finding id → CSS selector
 */
export async function extractPageContent(
  session,
  url,
  { targets = [], db, scanId, pageId, artifactRoot } = {},
) {
  const { context, page } = await newGuardedPage(
    session,
    { viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
    { blockMedia: true },
  );
  try {
    await page.goto(url, { waitUntil: "load", timeout: 30_000 });
    await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
    // Scroll through the page so lazy images and sections render, then back to the top.
    await page.evaluate(`(async () => {
      const step = Math.max(400, innerHeight * 0.8);
      for (let y = 0, i = 0; y < document.documentElement.scrollHeight && i < 30; y += step, i++) {
        scrollTo(0, y); await new Promise((r) => setTimeout(r, 120));
      }
      scrollTo(0, 0);
    })()`);
    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(500);
    const raw = await page.evaluate(contentScript({ targets }));

    const shots = [];
    if (db && artifactRoot) {
      for (const [i, s] of raw.sections.entries()) {
        if (i >= MAX_SECTION_SHOTS || s.rect.w < 50 || s.rect.h < 30) {
          shots.push(null);
          continue;
        }
        const clip = {
          x: Math.max(0, s.rect.x),
          y: Math.max(0, s.rect.y),
          width: Math.min(1366, s.rect.w),
          height: Math.min(1600, s.rect.h),
        };
        try {
          const buffer = await page.screenshot({
            type: "jpeg",
            quality: 55,
            fullPage: true,
            clip,
            timeout: 10_000,
          });
          shots.push(
            saveArtifact(db, artifactRoot, scanId, {
              pageId,
              kind: "section",
              viewport: `section-${i}`,
              width: clip.width,
              height: clip.height,
              mime: "image/jpeg",
              buffer,
            }),
          );
        } catch {
          shots.push(null);
        }
      }
    }
    return toModel(raw, shots);
  } finally {
    await context.close().catch(() => {});
  }
}

/** Raw script output → stable model with ids and finding links. */
export function toModel(raw, shots = []) {
  const findingsAt = new Map();
  for (const loc of raw.located ?? []) {
    if (loc.section === null) continue;
    const key = loc.item === null ? `s${loc.section}` : `s${loc.section}.${loc.item}`;
    if (!findingsAt.has(key)) findingsAt.set(key, []);
    findingsAt.get(key).push(loc.id);
  }
  const sections = raw.sections.map((s, si) => ({
    id: `s${si}`,
    order: si,
    type: s.type,
    title: s.title,
    selector: s.selector,
    rect: s.rect,
    screenshot: shots[si] ?? null,
    findingIds: findingsAt.get(`s${si}`) ?? [],
    items: s.items.map((it, ii) => {
      const { y: _y, ...rest } = it;
      return { id: `s${si}.${ii}`, order: ii, ...rest, findingIds: findingsAt.get(`s${si}.${ii}`) ?? [] };
    }),
  }));
  return {
    version: CONTENT_MODEL_VERSION,
    url: raw.url,
    title: raw.title,
    lang: raw.lang,
    pageHeight: raw.pageHeight,
    theme: raw.theme,
    sections,
    truncated: raw.truncated,
    unlocated: (raw.located ?? []).filter((l) => l.section === null).map((l) => l.id),
  };
}

/** Every remote media URL in a model — the media proxy serves only these. */
export function mediaUrls(model) {
  const urls = new Set();
  if (model.theme?.logo?.src) urls.add(model.theme.logo.src);
  for (const s of model.sections)
    for (const it of s.items) {
      if (it.type === "image" && it.src) urls.add(it.src);
      if (it.type === "card" && it.image?.src) urls.add(it.image.src);
      if (it.type === "video" && it.poster) urls.add(it.poster);
    }
  return urls;
}
