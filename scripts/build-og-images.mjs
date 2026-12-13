// SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only.
//
// Renders the link-preview images (Open Graph / X cards), 1200×630, in English
// and Turkish, from the city screenshot, the mark and the site fonts.
//
//   node scripts/build-og-images.mjs [hostname]      (default: siteworld.alpt.me)
//
// Needs Google Chrome installed (it drives it through playwright-core).
// Writes src/app/opengraph-image.jpg (with its .alt.txt) and public/og/tr.jpg.
// The Turkish image lives in public/ so it has a stable address; /tr names it,
// with its alt text, in its metadata.

import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright-core";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const host = process.argv[2] || "siteworld.alpt.me";

const dataUri = async (path, type) =>
  `data:${type};base64,${(await readFile(join(root, path))).toString("base64")}`;

const fonts = {
  display: [
    await dataUri(
      "node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wdth-normal.woff2",
      "font/woff2",
    ),
    await dataUri(
      "node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-ext-wdth-normal.woff2",
      "font/woff2",
    ),
  ],
  sans400: [
    await dataUri(
      "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2",
      "font/woff2",
    ),
    await dataUri(
      "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-ext-400-normal.woff2",
      "font/woff2",
    ),
  ],
  mono500: [
    await dataUri(
      "node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
      "font/woff2",
    ),
    await dataUri(
      "node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-500-normal.woff2",
      "font/woff2",
    ),
  ],
};
const city = await dataUri("public/landing/city.jpg", "image/jpeg");
const mark = await dataUri("src/app/icon.svg", "image/svg+xml");

const variants = [
  {
    out: "src/app/opengraph-image",
    lang: "en",
    headline: "Every website has a world.",
    body: "Scan a website and explore it as a 3D city: pages are towers, links are roads, problems have an address.",
    badge: "Free demo",
    alt: "SiteWorld: a website shown as a 3D night city with districts, towers and roads. Every website has a world.",
  },
  {
    out: "public/og/tr",
    altFile: false,
    lang: "tr",
    headline: "Her web sitesinin bir dünyası var.",
    body: "Bir siteyi tarayın, 3D şehir olarak keşfedin: sayfalar kule, linkler yol, sorunların bir adresi var.",
    badge: "Ücretsiz demo",
    alt: "SiteWorld: bir web sitesi, ilçeleri, kuleleri ve yollarıyla 3D gece şehri olarak. Her web sitesinin bir dünyası var.",
  },
];

const face = (family, srcs, weight) =>
  srcs
    .map(
      (src) => `@font-face{font-family:"${family}";src:url(${src}) format("woff2");font-weight:${weight};}`,
    )
    .join("");

const page = (v) => `<!doctype html><html lang="${v.lang}"><head><style>
${face("Display", fonts.display, "100 900")}${face("Sans", fonts.sans400, 400)}${face("Mono", fonts.mono500, 500)}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden;background:#050a18}
.city{position:absolute;inset:0 0 0 360px;background:url(${city}) 62% 38%/cover no-repeat}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#050a18 0%,#050a18 34%,rgba(5,10,24,.86) 47%,rgba(5,10,24,.25) 66%,rgba(5,10,24,0) 80%),linear-gradient(0deg,rgba(5,10,24,.7) 0%,rgba(5,10,24,0) 28%)}
.copy{position:absolute;left:72px;top:64px;bottom:64px;width:560px;display:flex;flex-direction:column;color:#eef2ff}
.brand{display:flex;align-items:center;gap:16px;font:700 38px/1 Display,sans-serif;letter-spacing:-.01em;font-stretch:100%}
.brand img{width:64px;height:64px}
h1{margin-top:auto;font:700 68px/1.02 Display,sans-serif;letter-spacing:-.02em;font-stretch:90%;text-wrap:balance}
p{margin-top:22px;font:400 25px/1.45 Sans,sans-serif;color:#c3cdec;max-width:520px;text-wrap:pretty}
.foot{margin-top:34px;display:flex;align-items:center;gap:14px;font:500 21px/1 Mono,monospace;color:#8a98c2}
.badge{background:#3d73ff;color:#fff;border-radius:8px;padding:9px 13px}
.road{position:absolute;left:0;right:0;bottom:0;height:6px;background:linear-gradient(90deg,#2fd8e8,#3d73ff 55%,#9a82ff)}
</style></head><body>
<div class="city"></div><div class="fade"></div>
<div class="copy">
  <div class="brand"><img src="${mark}" alt="">SiteWorld</div>
  <h1>${v.headline}</h1>
  <p>${v.body}</p>
  <div class="foot"><span class="badge">${v.badge}</span><span>${host}</span></div>
</div>
<div class="road"></div>
</body></html>`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const v of variants) {
    const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await tab.setContent(page(v), { waitUntil: "load" });
    await tab.evaluate(() => document.fonts.ready);
    await writeFile(join(root, `${v.out}.jpg`), await tab.screenshot({ type: "jpeg", quality: 88 }));
    if (v.altFile !== false) await writeFile(join(root, `${v.out}.alt.txt`), `${v.alt}\n`);
    await tab.close();
  }
  console.log("Open Graph images written (en, tr).");
} finally {
  await browser.close();
}
