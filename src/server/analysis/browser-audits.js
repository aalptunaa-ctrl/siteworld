/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createRequire } from "node:module";

import { browserLaunchOptions } from "../env.js";
import { assertHostResolvesPublic, publicInternetGuard } from "../security/ssrf.js";

import { axeRunScript, LAYOUT_CHECK, PERF_COLLECT, PERF_OBSERVERS } from "./page-scripts.js";

/**
 * Browser-based audits on a sample of pages, in the Chrome installed on the
 * machine (playwright-core):
 *
 * - accessibility: axe-core (WCAG 2.0/2.1/2.2 A and AA rules + best practices)
 * - performance:   lab measurement with the browser's own Performance APIs
 *                  (TTFB, FCP, LCP, CLS, TBT from long tasks, resources),
 *                  once as desktop and once as a throttled mid-range phone.
 *
 * Why not Lighthouse: Lighthouse drives its own browser, so the page's
 * sub-requests couldn't be checked against the network guard — a scanned
 * page could make the server request internal addresses. Here every request
 * is routed through the same guard as the crawler.
 *
 * These are lab numbers from one run on the scanning machine — not field
 * data (CrUX) and not Lighthouse scores.
 */

const require = createRequire(import.meta.url);

export const DEVICES = {
  desktop: {
    viewport: { width: 1350, height: 940 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
    cpu: 1,
    network: null,
  },
  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    cpu: 4,
    // Roughly "Slow 4G": 150 ms RTT, 1.6 Mbps down, 750 Kbps up.
    network: {
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    },
  },
};

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

export async function openAuditBrowser({ channel = "chrome", userAgent, guard = publicInternetGuard } = {}) {
  if (channel === "none")
    return { browser: null, reason: "Browser audits are disabled (SITEWORLD_BROWSER_CHANNEL=none)." };
  let chromium;
  try {
    ({ chromium } = await import("playwright-core"));
    const browser = await chromium.launch(browserLaunchOptions(channel));
    return { browser, userAgent, guard };
  } catch (error) {
    return {
      browser: null,
      reason: `No browser available for audits: ${String(error.message).split("\n")[0]}`,
    };
  }
}

/**
 * Six viewports for mobile and responsive checks. Screenshots are taken at
 * 1× pixel density to keep them small; they are evidence, not artwork.
 */
export const VIEWPORTS = [
  { id: "phone-small", label: "Small phone", width: 360, height: 800, kind: "mobile" },
  { id: "phone", label: "Phone", width: 390, height: 844, kind: "mobile" },
  { id: "tablet", label: "Tablet portrait", width: 768, height: 1024, kind: "tablet" },
  { id: "tablet-landscape", label: "Tablet landscape", width: 1024, height: 768, kind: "tablet" },
  { id: "laptop", label: "Laptop", width: 1366, height: 768, kind: "desktop" },
  { id: "desktop", label: "Desktop", width: 1920, height: 1080, kind: "desktop" },
];

export async function newGuardedPage(session, device, { blockMedia = false } = {}) {
  const { browser, userAgent, guard } = session;
  const d = typeof device === "string" ? DEVICES[device] : device;
  const context = await browser.newContext({
    userAgent: d.isMobile ? `${userAgent} Mobile` : userAgent,
    viewport: d.viewport,
    deviceScaleFactor: d.deviceScaleFactor,
    isMobile: d.isMobile,
    hasTouch: d.hasTouch,
    bypassCSP: true,
    serviceWorkers: "block",
  });
  const checks = new Map();
  const allowedHost = (host) => {
    if (!checks.has(host))
      checks.set(
        host,
        assertHostResolvesPublic(host, guard).then(
          () => true,
          () => false,
        ),
      );
    return checks.get(host);
  };
  await context.route("**/*", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.protocol === "data:" || u.protocol === "blob:") return route.continue();
    if (u.protocol !== "http:" && u.protocol !== "https:") return route.abort();
    if (blockMedia && ["media", "font"].includes(req.resourceType())) return route.abort();
    if (!guard.allowedPorts.has(u.port) || !(await allowedHost(u.hostname)))
      return route.abort("blockedbyclient");
    return route.continue();
  });
  const page = await context.newPage();
  return { context, page };
}

/** Run axe-core on one URL. */
export async function auditAccessibility(session, url, { timeoutMs = 30_000 } = {}) {
  const { context, page } = await newGuardedPage(session, "desktop", { blockMedia: true });
  try {
    await page.goto(url, { waitUntil: "load", timeout: timeoutMs });
    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
    return await page.evaluate(axeRunScript(require("axe-core").source, AXE_TAGS));
  } finally {
    await context.close().catch(() => {});
  }
}

/**
 * Above-the-fold desktop picture of a page at half resolution (640×400) —
 * the billboard on its building in the city.
 */
export async function captureThumbnail(session, url, { timeoutMs = 25_000 } = {}) {
  const { context, page } = await newGuardedPage(
    session,
    { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.5, isMobile: false, hasTouch: false },
    { blockMedia: true },
  );
  try {
    await page.goto(url, { waitUntil: "load", timeout: timeoutMs });
    await page.waitForLoadState("networkidle", { timeout: 2500 }).catch(() => {});
    await page.waitForTimeout(400);
    return await page.screenshot({ type: "jpeg", quality: 60, timeout: 10_000 });
  } finally {
    await context.close().catch(() => {});
  }
}

/**
 * Load a URL at the six viewports (one browser context per device kind,
 * resized between its viewports), run the layout check and take a viewport
 * screenshot at each.
 *
 * @returns {Promise<{ viewport: object, layout?: object, screenshot?: Buffer, error?: string }[]>}
 */
export async function captureViewports(session, url, { timeoutMs = 30_000, settleMs = 1200 } = {}) {
  const results = [];
  for (const kind of ["mobile", "tablet", "desktop"]) {
    const group = VIEWPORTS.filter((v) => v.kind === kind);
    const touch = kind !== "desktop";
    const { context, page } = await newGuardedPage(
      session,
      {
        viewport: { width: group[0].width, height: group[0].height },
        deviceScaleFactor: 1,
        isMobile: touch,
        hasTouch: touch,
      },
      { blockMedia: true },
    );
    try {
      await page.goto(url, { waitUntil: "load", timeout: timeoutMs });
      await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(settleMs); // late pop-ups and banners
      for (const [i, viewport] of group.entries()) {
        try {
          if (i > 0) {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            await page.waitForTimeout(500);
          }
          await page.evaluate("window.scrollTo(0, 0)");
          const layout = await page.evaluate(LAYOUT_CHECK);
          const screenshot = await page.screenshot({ type: "jpeg", quality: 60, timeout: 10_000 });
          results.push({ viewport, layout, screenshot });
        } catch (error) {
          results.push({ viewport, error: String(error.message).split("\n")[0] });
        }
      }
    } catch (error) {
      for (const viewport of group) results.push({ viewport, error: String(error.message).split("\n")[0] });
    } finally {
      await context.close().catch(() => {});
    }
  }
  return results;
}

/** Lab performance measurement of one URL on one device profile. */
export async function measurePerformance(session, url, device, { timeoutMs = 45_000 } = {}) {
  const d = DEVICES[device];
  const { context, page } = await newGuardedPage(session, device);
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    if (d.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: d.cpu });
    if (d.network) await cdp.send("Network.emulateNetworkConditions", { offline: false, ...d.network });

    await page.addInitScript(PERF_OBSERVERS);

    const started = Date.now();
    await page.goto(url, { waitUntil: "load", timeout: timeoutMs });
    // Let late paints and layout shifts settle.
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1500);

    const raw = await page.evaluate(PERF_COLLECT);
    return summarizePerformance(raw, device, Date.now() - started);
  } finally {
    await context.close().catch(() => {});
  }
}

function summarizePerformance(raw, device, wallMs) {
  const byType = {};
  let totalBytes = raw.documentTransfer ?? 0;
  for (const r of raw.resources) {
    const key = r.type === "link" ? "css" : r.type === "img" || r.type === "image" ? "image" : r.type;
    byType[key] ??= { count: 0, bytes: 0 };
    byType[key].count++;
    byType[key].bytes += r.transfer || 0;
    totalBytes += r.transfer || 0;
  }
  const thirdParty = {};
  for (const r of raw.resources.filter((x) => x.thirdParty)) {
    thirdParty[r.host] ??= { requests: 0, bytes: 0 };
    thirdParty[r.host].requests++;
    thirdParty[r.host].bytes += r.transfer || 0;
  }
  const largeImages = raw.resources
    .filter(
      (r) =>
        (r.type === "img" || r.type === "image" || /\.(jpe?g|png|gif)(\?|$)/i.test(r.url)) &&
        r.transfer > 150 * 1024,
    )
    .sort((a, b) => b.transfer - a.transfer)
    .slice(0, 8)
    .map((r) => ({ url: r.url, bytes: r.transfer, legacyFormat: /\.(jpe?g|png|gif)(\?|$)/i.test(r.url) }));
  const uncompressed = raw.resources
    .filter(
      (r) =>
        (r.type === "script" || r.type === "link" || r.type === "css") &&
        r.decoded > 20 * 1024 &&
        r.encoded > 0 &&
        r.encoded === r.decoded,
    )
    .slice(0, 8)
    .map((r) => ({ url: r.url, bytes: r.decoded }));
  const renderBlocking = raw.resources
    .filter((r) => r.blocking)
    .slice(0, 15)
    .map((r) => ({ url: r.url, bytes: r.transfer, ms: Math.round(r.duration) }));

  const metrics = {
    ttfb: round(raw.ttfb),
    fcp: round(raw.fcp),
    lcp: round(raw.lcp),
    cls: raw.cls,
    tbt: raw.tbt,
    load: round(raw.load),
    domContentLoaded: round(raw.domContentLoaded),
  };
  return {
    device,
    metrics,
    score: labScore(metrics, device),
    requests: raw.resources.length + 1,
    totalBytes,
    byType,
    thirdParty: Object.entries(thirdParty)
      .map(([host, v]) => ({ host, ...v }))
      .sort((a, b) => b.requests - a.requests)
      .slice(0, 10),
    largeImages,
    uncompressed,
    renderBlocking,
    wallMs,
  };
}

const round = (v) => (v === null || v === undefined ? null : Math.round(v));

/**
 * Score 0–100 from lab metrics using Lighthouse's published log-normal
 * curves and weights (v10+), re-normalized because Speed Index isn't
 * measured. Labelled as a SiteWorld lab score, never as a Lighthouse score.
 */
export const SCORE_CURVES = {
  mobile: { fcp: [1800, 3000, 0.1], lcp: [2500, 4000, 0.25], tbt: [200, 600, 0.3], cls: [0.1, 0.25, 0.25] },
  desktop: { fcp: [934, 1600, 0.1], lcp: [1200, 2400, 0.25], tbt: [150, 350, 0.3], cls: [0.1, 0.25, 0.25] },
};

export function labScore(metrics, device) {
  const curves = SCORE_CURVES[device];
  let total = 0;
  let weights = 0;
  for (const [key, [p10, median, weight]] of Object.entries(curves)) {
    const value = metrics[key];
    if (value === null || value === undefined) continue;
    total += logNormalScore(value, p10, median) * weight;
    weights += weight;
  }
  return weights === 0 ? null : Math.round((total / weights) * 100);
}

export function logNormalScore(value, p10, median) {
  if (value <= 0) return 1;
  const INVERSE_ERFC_ONE_FIFTH = 0.9061938024368232;
  const standardized = (Math.log(value / median) * INVERSE_ERFC_ONE_FIFTH) / -Math.log(p10 / median);
  const score = erfc(standardized) / 2;
  return Math.min(1, Math.max(0, score));
}

/** Complementary error function (Abramowitz–Stegun 7.1.26, |ε| < 1.5e-7). */
function erfc(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}
