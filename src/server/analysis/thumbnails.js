/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { saveArtifact } from "../artifacts/store.js";

import { captureThumbnail } from "./browser-audits.js";

/**
 * Billboard snapshots: the real above-the-fold view of each page (desktop
 * 1280×800 at half scale, so 640×400 JPEG), taken in a few browser contexts
 * at once. Used by the analysis run and by on-demand requests from the city.
 *
 * @param {{ id: string, final_url: string }[]} pages
 * @returns {Promise<{ saved: Map<string, string>, failed: Map<string, string> }>} pageId → artifactId / error
 */
export async function captureThumbnails(
  db,
  artifactRoot,
  scanId,
  session,
  pages,
  { concurrency = 3, stop = () => false, onStart = () => {}, onDone = () => {} } = {},
) {
  const saved = new Map();
  const failed = new Map();
  let next = 0;
  async function worker() {
    while (next < pages.length) {
      if (stop()) return;
      const index = next++;
      const page = pages[index];
      onStart(page, index);
      try {
        const buffer = await captureThumbnail(session, page.final_url);
        const id = saveArtifact(db, artifactRoot, scanId, {
          pageId: page.id,
          kind: "thumbnail",
          viewport: "desktop-fold",
          width: 640,
          height: 400,
          mime: "image/jpeg",
          buffer,
        });
        saved.set(page.id, id);
        onDone(page, null);
      } catch (error) {
        const message = String(error?.message ?? error).split("\n")[0];
        failed.set(page.id, message);
        onDone(page, message);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, pages.length) }, worker));
  return { saved, failed };
}
