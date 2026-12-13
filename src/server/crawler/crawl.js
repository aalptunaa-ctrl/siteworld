/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { isInternalUrl, normalizeUrl } from "@/features/world/graph/url.js";

import {
  addEvent,
  countQueryVariants,
  enqueueUrl,
  frontierCount,
  getScan,
  insertPage,
  markFrontier,
  nextQueued,
  pageByNormalized,
  refreshCounters,
  updateScan,
} from "../db/scan-repository.js";
import { now } from "../db/index.js";
import { ROBOTS_TOKEN } from "../env.js";
import { enqueueJob } from "../queue/job-queue.js";
import { isUnsafe, safeFetch } from "../security/safe-fetch.js";
import { publicInternetGuard } from "../security/ssrf.js";

import { extractPage } from "./extract.js";
import { createRenderer } from "./render.js";
import { groupFor, isAllowed, robotsFromResponse } from "./robots.js";
import { parseSitemap } from "./sitemap.js";

/** Default and maximum crawl limits. Requests may lower them, never raise above the max. */
export const DEFAULT_LIMITS = Object.freeze({
  maxPages: 200,
  maxDepth: 6,
  maxDurationMs: 10 * 60_000,
  requestTimeoutMs: 15_000,
  concurrency: 3,
  maxRenders: 25,
  maxBytes: 5 * 1024 * 1024,
});
export const MAX_LIMITS = Object.freeze({
  maxPages: 2000,
  maxDepth: 12,
  maxDurationMs: 45 * 60_000,
  concurrency: 6,
  maxRenders: 200,
});

const MIN_DELAY_MS = 250;
const MAX_CRAWL_DELAY_MS = 10_000;
const MAX_QUERY_VARIANTS = 15;
const MAX_SITEMAP_FILES = 10;
const NOT_A_PAGE =
  /\.(pdf|jpe?g|png|gif|webp|avif|svg|ico|bmp|tiff?|zip|gz|tgz|tar|rar|7z|mp4|m4v|webm|mp3|wav|ogg|mov|avi|woff2?|ttf|otf|eot|exe|dmg|pkg|iso|apk|css|js|mjs|map|json|xml|rss|atom|csv|xlsx?|docx?|pptx?|txt)$/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Crawl one scan to completion (or to a limit, cancellation or failure).
 * Safe to call again after an interruption: it continues from the
 * persisted frontier.
 *
 * @param {import("node:sqlite").DatabaseSync} db
 * @param {string} scanId
 * @param {{ guard?: object, userAgent?: string, browserChannel?: string, renderer?: object | null, delayMs?: number }} [deps]
 */
export async function runCrawl(db, scanId, deps = {}) {
  const guard = deps.guard ?? publicInternetGuard;
  const userAgent = deps.userAgent ?? `${ROBOTS_TOKEN}/0.2`;
  let scan = getScan(db, scanId);
  if (!scan || scan.status === "completed" || scan.status === "cancelled") return scan;
  const limits = scan.limits;
  const emit = (type, payload) => addEvent(db, scanId, type, payload);
  const fetchOpts = { guard, userAgent, timeoutMs: limits.requestTimeoutMs, maxBytes: limits.maxBytes };
  const resumed = Boolean(scan.startedAt);
  const deadline = Date.now() + limits.maxDurationMs;

  updateScan(db, scanId, {
    status: "running",
    stage: "initializing",
    startedAt: scan.startedAt ?? now(),
    error: null,
  });
  emit(resumed ? "scan.resumed" : "scan.started", { url: scan.requestedUrl, limits });

  let renderer = null;
  try {
    // ── Robots and seed ───────────────────────────────────────────────────
    const requested = new URL(scan.requestedUrl);
    let robots = scan.robots ?? (await readRobots(requested.origin, fetchOpts));
    updateScan(db, scanId, { robots });
    if (!resumed) {
      if (!allowedByRobots(robots, requested)) {
        return finish("failed", "robots.txt does not allow crawling the start page.");
      }
      enqueueUrl(db, scanId, {
        normalizedUrl: normalizeUrl(scan.requestedUrl),
        url: scan.requestedUrl,
        depth: 0,
        via: "seed",
      });
      emit("page.discovered", { url: scan.requestedUrl, depth: 0, via: "seed" });
    }

    renderer =
      deps.renderer !== undefined
        ? deps.renderer
        : await createRenderer({ channel: deps.browserChannel, userAgent, guard });
    const crawlDelay = Math.min(
      MAX_CRAWL_DELAY_MS,
      Math.max(deps.delayMs ?? MIN_DELAY_MS, (robots.crawlDelay ?? 0) * 1000),
    );
    let renders = scan.progress.renderedPages;
    let sitemapsRead = Boolean(scan.sitemaps);

    // ── Crawl loop ────────────────────────────────────────────────────────
    updateScan(db, scanId, { stage: "crawling" });
    emit("scan.stage", { stage: "crawling" });
    for (;;) {
      scan = getScan(db, scanId);
      if (scan.cancelRequested) return finish("cancelled", null);
      if (Date.now() > deadline) {
        emit("scan.limit", {
          limit: "time",
          message: "Time limit reached; remaining pages were not crawled.",
        });
        break;
      }
      const done = scan.progress.processedPages + scan.progress.failedPages;
      if (done >= limits.maxPages) {
        emit("scan.limit", { limit: "pages", message: `Page limit (${limits.maxPages}) reached.` });
        break;
      }

      // Sitemaps are read once the root is known (after the first page).
      if (!sitemapsRead && scan.rootUrl) {
        updateScan(db, scanId, { stage: "discovering" });
        emit("scan.stage", { stage: "discovering" });
        const sitemaps = await readSitemaps(db, scanId, scan.rootUrl, robots, limits, fetchOpts, emit);
        updateScan(db, scanId, { sitemaps, stage: "crawling" });
        emit("scan.stage", { stage: "crawling" });
        sitemapsRead = true;
      }

      const batch = nextQueued(db, scanId, Math.min(limits.concurrency, limits.maxPages - done));
      if (batch.length === 0) break;

      await Promise.all(
        batch.map(async (item, i) => {
          await sleep(i * crawlDelay);
          const result = await crawlOne(db, scanId, item, {
            robots,
            limits,
            fetchOpts,
            renderer: renders < limits.maxRenders ? renderer : null,
            emit,
          });
          if (result?.rendered) renders++;
          if (result?.newRobots) robots = result.newRobots;
        }),
      );
      refreshCounters(db, scanId);
      const s = getScan(db, scanId);
      emit("scan.progress", {
        ...s.progress,
        queued:
          frontierCount(db, scanId) -
          s.progress.processedPages -
          s.progress.failedPages -
          s.progress.skippedPages,
      });
      await sleep(crawlDelay);
    }

    // ── Finish ────────────────────────────────────────────────────────────
    scan = getScan(db, scanId);
    if (!scan.rootUrl || !pageByNormalized(db, scanId, scan.rootUrl)) {
      return finish("failed", "The start page could not be fetched.");
    }
    // Anything still queued was cut off by a limit.
    db.prepare(
      "UPDATE frontier SET status = 'skipped', reason = 'limit' WHERE scan_id = ? AND status = 'queued'",
    ).run(scanId);
    if (deps.analyze === false) {
      updateScan(db, scanId, { stage: "building-graph" });
      emit("scan.stage", { stage: "building-graph" });
      return finish("completed", null);
    }
    // Analysis runs as its own job; the scan stays "running" until it's done.
    refreshCounters(db, scanId);
    updateScan(db, scanId, { stage: "analyzing", currentUrl: null });
    emit("scan.stage", { stage: "analyzing" });
    enqueueJob(db, {
      type: "scan.analyze",
      payload: { scanId },
      dedupeKey: `analyze:${scanId}`,
      maxAttempts: 2,
    });
    return getScan(db, scanId);
  } catch (error) {
    if (error?.code === "unsafe_url" || isUnsafe(error))
      return finish("failed", "The address points to a private or reserved network and was not scanned.");
    throw error;
  } finally {
    await renderer?.close?.();
  }

  function finish(status, message) {
    refreshCounters(db, scanId);
    db.prepare(
      "UPDATE frontier SET status = 'skipped', reason = ? WHERE scan_id = ? AND status = 'queued'",
    ).run(status, scanId);
    updateScan(db, scanId, {
      status,
      stage: status,
      error: message,
      currentUrl: null,
      completedAt: now(),
    });
    refreshCounters(db, scanId);
    const final = getScan(db, scanId);
    emit(
      status === "completed" ? "scan.completed" : status === "cancelled" ? "scan.cancelled" : "scan.failed",
      {
        ...final.progress,
        reason: message,
      },
    );
    return final;
  }
}

async function readRobots(origin, fetchOpts) {
  const url = `${origin}/robots.txt`;
  let status = null;
  let text = "";
  let error = null;
  try {
    const res = await safeFetch(url, { ...fetchOpts, maxBytes: 512 * 1024, accept: "text/plain,*/*;q=0.5" });
    status = res.status;
    text = res.body.toString("utf8");
  } catch (e) {
    if (isUnsafe(e)) throw e;
    error = e.message;
  }
  // Keep only what the crawler needs: our group's rules and the sitemap list.
  const parsed = robotsFromResponse(status ?? 503, text);
  const group = groupFor(parsed, ROBOTS_TOKEN);
  return {
    url,
    status,
    state: parsed.state,
    error,
    rules: group.rules,
    crawlDelay: group.crawlDelay,
    sitemaps: parsed.sitemaps,
  };
}

function allowedByRobots(robots, url) {
  return isAllowed({ rules: robots.rules ?? [] }, url.pathname + url.search);
}

async function readSitemaps(db, scanId, rootUrl, robots, limits, fetchOpts, emit) {
  const origin = new URL(rootUrl).origin;
  const queue = robots.sitemaps?.length ? [...robots.sitemaps] : [`${origin}/sitemap.xml`];
  const seen = new Set();
  const report = [];
  let added = 0;
  const budget = limits.maxPages * 3;
  while (queue.length && seen.size < MAX_SITEMAP_FILES) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    try {
      const res = await safeFetch(url, {
        ...fetchOpts,
        maxBytes: 20 * 1024 * 1024,
        accept: "application/xml,text/xml,*/*;q=0.5",
      });
      if (res.status !== 200) {
        report.push({ url, status: res.status, urls: 0 });
        continue;
      }
      const { sitemaps, urls } = parseSitemap(res.body);
      queue.push(...sitemaps);
      let count = 0;
      for (const { loc } of urls) {
        const normalized = normalizeUrl(loc);
        if (
          !normalized ||
          !isInternalUrl(normalized, rootUrl) ||
          NOT_A_PAGE.test(new URL(normalized).pathname)
        )
          continue;
        count++;
        db.prepare("INSERT OR IGNORE INTO sitemap_urls (scan_id, normalized_url) VALUES (?, ?)").run(
          scanId,
          normalized,
        );
        if (
          added < budget &&
          enqueueUrl(db, scanId, {
            normalizedUrl: normalized,
            url: loc,
            depth: limits.maxDepth,
            via: "sitemap",
          })
        ) {
          added++;
          emit("page.discovered", { url: normalized, depth: null, via: "sitemap" });
        }
      }
      report.push({ url, status: res.status, urls: count, nested: sitemaps.length });
    } catch (error) {
      if (isUnsafe(error)) continue;
      report.push({ url, status: null, urls: 0, error: error.message });
    }
  }
  return { files: report, added };
}

async function crawlOne(db, scanId, item, { robots, limits, fetchOpts, renderer, emit }) {
  const scan = getScan(db, scanId);
  const rootUrl = scan.rootUrl ?? normalizeUrl(scan.requestedUrl);
  const target = new URL(item.url);
  if (item.via !== "seed" && !allowedByRobots(robots, target)) {
    markFrontier(db, scanId, item.normalized_url, "skipped", { reason: "robots.txt" });
    emit("page.skipped", { url: item.url, reason: "robots.txt" });
    return null;
  }
  updateScan(db, scanId, { currentUrl: item.url });

  let res;
  try {
    res = await safeFetch(item.url, fetchOpts);
  } catch (error) {
    if (isUnsafe(error)) {
      markFrontier(db, scanId, item.normalized_url, "skipped", { reason: "unsafe address" });
      emit("page.skipped", { url: item.url, reason: "points to a private or reserved network" });
      if (item.via === "seed") throw error;
      return null;
    }
    markFrontier(db, scanId, item.normalized_url, "failed", { reason: error.code ?? error.message });
    insertPage(db, scanId, {
      url: item.url,
      normalizedUrl: item.normalized_url,
      finalUrl: item.url,
      statusCode: null,
      depth: item.depth,
      via: item.via,
      error: error.message,
    });
    emit("page.failed", { url: item.url, reason: error.message });
    return null;
  }

  const finalNormalized = normalizeUrl(res.finalUrl) ?? item.normalized_url;
  let newRobots = null;

  // The start page defines the site (it may redirect, e.g. to www.).
  if (item.via === "seed") {
    updateScan(db, scanId, { rootUrl: finalNormalized });
    if (new URL(res.finalUrl).origin !== target.origin) {
      newRobots = await readRobots(new URL(res.finalUrl).origin, fetchOpts);
      updateScan(db, scanId, { robots: newRobots });
    }
  }
  const siteRoot = item.via === "seed" ? finalNormalized : rootUrl;

  if (!isInternalUrl(res.finalUrl, siteRoot)) {
    markFrontier(db, scanId, item.normalized_url, "skipped", {
      reason: "redirects off-site",
      resolvedUrl: finalNormalized,
    });
    emit("page.skipped", { url: item.url, reason: `redirects to ${new URL(res.finalUrl).host}` });
    return { newRobots };
  }
  if (finalNormalized !== item.normalized_url && pageByNormalized(db, scanId, finalNormalized)) {
    // Redirect to a page we already have.
    markFrontier(db, scanId, item.normalized_url, "done", {
      reason: "redirect",
      resolvedUrl: finalNormalized,
    });
    return { newRobots };
  }
  if (finalNormalized !== item.normalized_url) {
    // Claim the final URL so it isn't crawled again under its own name.
    enqueueUrl(db, scanId, {
      normalizedUrl: finalNormalized,
      url: res.finalUrl,
      depth: item.depth,
      via: "link",
    });
    markFrontier(db, scanId, finalNormalized, "done", {
      reason: "redirect target",
      resolvedUrl: finalNormalized,
    });
  }

  const contentType = res.headers["content-type"] ?? null;
  const isHtml = /text\/html|application\/xhtml\+xml/i.test(contentType ?? "");
  const base = {
    url: item.url,
    normalizedUrl: finalNormalized,
    finalUrl: res.finalUrl,
    statusCode: res.status,
    contentType,
    contentEncoding: res.encoding,
    redirectChain: res.redirectChain.length
      ? [...res.redirectChain, { url: res.finalUrl, status: res.status }]
      : null,
    depth: item.depth,
    via: item.via,
    responseMs: res.totalMs,
    ttfbMs: res.ttfbMs,
    bytes: res.compressedBytes,
    truncated: res.truncated,
    meta: { headers: pickHeaders(res.headers) },
  };

  if (!isHtml || res.status >= 400) {
    insertPage(db, scanId, { ...base, isHtml });
    markFrontier(db, scanId, item.normalized_url, "done", { resolvedUrl: finalNormalized });
    emit(res.status >= 400 ? "page.failed" : "page.scanned", {
      url: res.finalUrl,
      status: res.status,
      reason: res.status >= 400 ? `HTTP ${res.status}` : "not an HTML page",
    });
    return { newRobots };
  }

  let extracted = extractPage(decode(res.body, contentType), res.finalUrl, siteRoot);
  let rendered = false;
  let renderReason = extracted.renderHint;
  if (renderReason && renderer) {
    try {
      const r = await renderer.render(res.finalUrl);
      if (r?.html) {
        extracted = extractPage(r.html, r.finalUrl ?? res.finalUrl, siteRoot);
        rendered = true;
      }
    } catch (error) {
      renderReason = `${renderReason} (render failed: ${error.message.split("\n")[0]})`;
    }
  }

  const robotsMeta = extracted.metaRobots ?? "";
  const followLinks = !/\bnofollow\b|\bnone\b/.test(robotsMeta);
  insertPage(
    db,
    scanId,
    {
      ...base,
      isHtml: true,
      rendered,
      renderReason,
      title: extracted.title,
      description: extracted.description,
      canonical: extracted.canonical,
      lang: extracted.lang,
      metaRobots: extracted.metaRobots,
      wordCount: extracted.wordCount,
      headingCount: extracted.headingCount,
      h1Count: extracted.h1Count,
      imageCount: extracted.imageCount,
      imagesMissingAlt: extracted.imagesMissingAlt,
      internalLinks: extracted.internalLinks,
      externalLinks: extracted.externalLinks,
      structuredDataCount: extracted.structuredDataCount,
      contentHash: extracted.contentHash,
      headings: extracted.headings,
      sections: extracted.sections,
      meta: {
        ...base.meta,
        og: extracted.og,
        twitter: extracted.twitter,
        relNext: extracted.relNext,
        relPrev: extracted.relPrev,
        tech: extracted.tech,
      },
    },
    extracted.links,
  );
  markFrontier(db, scanId, item.normalized_url, "done", { resolvedUrl: finalNormalized });
  emit("page.scanned", {
    url: res.finalUrl,
    status: res.status,
    title: extracted.title,
    depth: item.depth,
    rendered,
    links: extracted.links.length,
  });

  // ── Discover ──────────────────────────────────────────────────────────
  if (followLinks && item.depth + 1 <= limits.maxDepth) {
    for (const link of extracted.links) {
      if (!link.internal || link.nofollow) continue;
      const u = new URL(link.normalized);
      if (NOT_A_PAGE.test(u.pathname)) continue;
      if (u.search && countQueryVariants(db, scanId, `${u.origin}${u.pathname}`) >= MAX_QUERY_VARIANTS)
        continue;
      if (
        enqueueUrl(db, scanId, {
          normalizedUrl: link.normalized,
          url: link.href,
          depth: item.depth + 1,
          via: "link",
        })
      ) {
        emit("page.discovered", { url: link.normalized, depth: item.depth + 1, via: "link" });
      }
    }
  }
  return { rendered, newRobots };
}

function decode(buffer, contentType) {
  const charset =
    /charset=([^;]+)/i
      .exec(contentType ?? "")?.[1]
      ?.trim()
      .replace(/["']/g, "") ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(buffer);
  } catch {
    return new TextDecoder("utf-8").decode(buffer);
  }
}

const KEPT_HEADERS = [
  "content-type",
  "content-encoding",
  "cache-control",
  "server",
  "x-powered-by",
  "strict-transport-security",
  "content-security-policy",
  "x-content-type-options",
  "x-frame-options",
  "referrer-policy",
  "permissions-policy",
  "x-robots-tag",
  "last-modified",
  "etag",
  "cross-origin-opener-policy",
  "access-control-allow-origin",
  // Hosting and platform hints for technology detection.
  "via",
  "link",
  "x-generator",
  "x-aspnet-version",
  "cf-ray",
  "x-vercel-id",
  "x-nf-request-id",
  "x-amz-cf-id",
  "x-served-by",
  "x-shopid",
  "x-shopify-stage",
  "x-wix-request-id",
  "x-akamai-transformed",
];
function pickHeaders(headers) {
  const out = {};
  for (const key of KEPT_HEADERS) if (headers[key]) out[key] = headers[key].slice(0, 2000);
  const cookies = parseSetCookies(headers["set-cookie"]);
  if (cookies.length) out.cookies = cookies;
  return out;
}

/**
 * Cookie names and attributes from Set-Cookie headers. Values are never
 * stored — they may be session tokens.
 */
export function parseSetCookies(raw) {
  if (!raw) return [];
  return raw
    .split("\n")
    .map((line) => {
      const [pair, ...attrs] = line.split(";").map((p) => p.trim());
      const name = pair.split("=")[0]?.trim();
      if (!name) return null;
      const lower = attrs.map((a) => a.toLowerCase());
      const sameSite = lower.find((a) => a.startsWith("samesite="))?.split("=")[1] ?? null;
      return {
        name: name.slice(0, 80),
        secure: lower.includes("secure"),
        httpOnly: lower.includes("httponly"),
        sameSite,
      };
    })
    .filter(Boolean)
    .slice(0, 20);
}
