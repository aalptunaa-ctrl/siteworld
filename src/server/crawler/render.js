/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { browserLaunchOptions } from "../env.js";
import { assertHostResolvesPublic, publicInternetGuard } from "../security/ssrf.js";

/**
 * Headless rendering for client-side-rendered pages, through the Chrome
 * already installed on the machine (playwright-core, no browser download).
 * One browser per crawl, a fresh context per page. Every request the page
 * makes is checked against the network guard; images, media and fonts are
 * skipped because only the DOM is needed.
 *
 * Limitation: Chrome resolves DNS itself, so sub-requests are checked by a
 * lookup just before they're allowed, not pinned at connect time like
 * server-side fetches.
 */
export async function createRenderer({
  channel = "chrome",
  userAgent,
  guard = publicInternetGuard,
  timeoutMs = 20_000,
} = {}) {
  if (channel === "none") return null;
  let chromium;
  try {
    ({ chromium } = await import("playwright-core"));
  } catch {
    return null;
  }
  let browser;
  try {
    browser = await chromium.launch(browserLaunchOptions(channel));
  } catch (error) {
    console.warn(`[crawler] JavaScript rendering unavailable: ${error.message.split("\n")[0]}`);
    return null;
  }
  const hostChecks = new Map();
  const checkHost = (host) => {
    if (!hostChecks.has(host))
      hostChecks.set(
        host,
        assertHostResolvesPublic(host, guard).then(
          () => true,
          () => false,
        ),
      );
    return hostChecks.get(host);
  };

  return {
    async render(url) {
      const context = await browser.newContext({
        userAgent,
        javaScriptEnabled: true,
        serviceWorkers: "block",
      });
      const page = await context.newPage();
      try {
        await page.route("**/*", async (route) => {
          const req = route.request();
          const u = new URL(req.url());
          if (u.protocol === "data:" || u.protocol === "blob:") return route.continue();
          if (u.protocol !== "http:" && u.protocol !== "https:") return route.abort();
          if (["image", "media", "font"].includes(req.resourceType())) return route.abort();
          if (!guard.allowedPorts.has(u.port) || !(await checkHost(u.hostname)))
            return route.abort("blockedbyclient");
          return route.continue();
        });
        const started = performance.now();
        const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: timeoutMs });
        await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
        return {
          html: await page.content(),
          status: response?.status() ?? null,
          finalUrl: page.url(),
          renderMs: Math.round(performance.now() - started),
        };
      } finally {
        await context.close().catch(() => {});
      }
    },
    async close() {
      await browser.close().catch(() => {});
    },
  };
}
