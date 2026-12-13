// SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only.
//
// Renders the raster icons from the one source mark, src/app/icon.svg.
// Run it after changing the mark:  node scripts/build-icons.mjs
//
// Needs Google Chrome installed (it drives it through playwright-core).
// Writes:
//   src/app/favicon.ico          16, 32 and 48 px (PNG entries) for old browsers and crawlers
//   src/app/apple-icon.png       180 px, opaque, for iOS home screens
//   public/icons/icon-192.png    PWA icon
//   public/icons/icon-512.png    PWA icon
//   public/icons/maskable-512.png  PWA icon with the safe-zone padding Android masks need

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright-core";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const markSvg = await readFile(join(root, "src/app/icon.svg"), "utf8");
const markUri = `data:image/svg+xml;base64,${Buffer.from(markSvg).toString("base64")}`;

/** Night-sky background behind opaque icons (palette.night950). */
const BACKGROUND = "#050a18";

/**
 * Renders the mark on a fresh page sized exactly to the icon.
 * @param {import("playwright-core").Browser} browser
 * @param {number} size output edge in px
 * @param {{ background?: string, scale?: number }} [options] scale = mark size relative to the canvas
 */
async function render(browser, size, { background = "transparent", scale = 1 } = {}) {
  const mark = Math.round(size * scale);
  const inset = (size - mark) / 2;
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  try {
    await page.setContent(
      `<!doctype html><html style="margin:0;overflow:hidden;background:${background}">` +
        `<body style="margin:0;overflow:hidden;background:${background}">` +
        `<img src="${markUri}" style="position:fixed;left:${inset}px;top:${inset}px;width:${mark}px;height:${mark}px">` +
        `</body></html>`,
    );
    await page.locator("img").evaluate((img) => img.decode());
    return await page.screenshot({
      omitBackground: background === "transparent",
      type: "png",
      clip: { x: 0, y: 0, width: size, height: size },
    });
  } finally {
    await page.close();
  }
}

/** Packs PNG images into one .ico file (PNG-compressed entries, supported since Windows Vista). */
function toIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + 16 * entries.length;
  const dir = entries.map(({ size, png }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  return Buffer.concat([header, ...dir, ...entries.map((e) => e.png)]);
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const ico = [];
  for (const size of [16, 32, 48]) ico.push({ size, png: await render(browser, size) });
  await writeFile(join(root, "src/app/favicon.ico"), toIco(ico));

  // iOS fills transparency with black and rounds the corners itself.
  await writeFile(
    join(root, "src/app/apple-icon.png"),
    await render(browser, 180, { background: BACKGROUND, scale: 0.86 }),
  );

  await mkdir(join(root, "public/icons"), { recursive: true });
  await writeFile(join(root, "public/icons/icon-192.png"), await render(browser, 192));
  await writeFile(join(root, "public/icons/icon-512.png"), await render(browser, 512));
  // Maskable: keep the mark inside the central 80% safe circle.
  await writeFile(
    join(root, "public/icons/maskable-512.png"),
    await render(browser, 512, { background: BACKGROUND, scale: 0.78 }),
  );

  console.log("Icons written: favicon.ico, apple-icon.png, public/icons/*.png");
} finally {
  await browser.close();
}
