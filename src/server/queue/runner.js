/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { runAnalysis } from "../analysis/run-analysis.js";
import { runCrawl } from "../crawler/crawl.js";
import { getDb } from "../db/index.js";
import { addEvent, updateScan } from "../db/scan-repository.js";
import { serverEnv } from "../env.js";

import { claimJob, completeJob, failJob, requeueInterrupted } from "./job-queue.js";

/** Extra slots for building interiors, on top of SITEWORLD_MAX_ACTIVE_SCANS. */
const EXPRESS_LANES = 1;

/**
 * In-process job runner. Polls the persistent queue and runs jobs
 * concurrently up to SITEWORLD_MAX_ACTIVE_SCANS, most urgent first (see
 * JOB_PRIORITY). One extra lane takes only building interiors
 * (page.content): a visitor waits on those, and they would otherwise sit
 * behind a scan that can run for minutes. Started once per server
 * (instrumentation.js) and lazily on the first scan request. Timers are
 * unref'd so a build or test process can always exit.
 */
export function ensureRunner(options = {}) {
  if (globalThis.__siteworldRunner) {
    globalThis.__siteworldRunner.kick();
    return globalThis.__siteworldRunner;
  }
  const db = options.db ?? getDb();
  const env = serverEnv();
  const max = options.maxActive ?? env.SITEWORLD_MAX_ACTIVE_SCANS;
  const pollMs = options.pollMs ?? 1000;
  const deps = options.crawlDeps ?? {
    userAgent: env.SITEWORLD_USER_AGENT,
    browserChannel: env.SITEWORLD_BROWSER_CHANNEL,
  };

  const interrupted = requeueInterrupted(db);
  if (interrupted) console.info(`[siteworld] re-queued ${interrupted} interrupted job(s)`);

  let active = 0;
  let express = 0;
  let timer = null;
  let stopped = false;

  const schedule = (ms) => {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(tick, ms);
    timer.unref?.();
  };

  async function run(job) {
    const { scanId } = job.payload;
    if (job.type === "page.thumbnails") {
      try {
        const { runThumbnailJob } = await import("../services/thumbnail-service.js");
        await runThumbnailJob(db, job.payload, deps);
        completeJob(db, job.id, "done");
      } catch (error) {
        console.error(`[siteworld] snapshots for ${scanId} failed:`, error);
        failJob(db, job, error);
      }
      return;
    }
    if (job.type === "page.content") {
      try {
        const { runContentJob } = await import("../services/content-service.js");
        await runContentJob(db, job.payload, deps);
        completeJob(db, job.id, "done");
      } catch (error) {
        console.error(`[siteworld] content ${job.payload.pageId} failed:`, error);
        failJob(db, job, error);
      }
      return;
    }
    try {
      const scan =
        job.type === "scan.analyze" ? await runAnalysis(db, scanId, deps) : await runCrawl(db, scanId, deps);
      completeJob(db, job.id, scan?.status === "cancelled" ? "cancelled" : "done");
    } catch (error) {
      console.error(`[siteworld] crawl ${scanId} failed:`, error);
      const retry = failJob(db, job, error);
      if (retry) {
        updateScan(db, scanId, {
          status: "queued",
          stage: "queued",
          error: `Retrying after an error: ${error.message}`,
        });
        addEvent(db, scanId, "scan.retrying", { reason: error.message, attempt: job.attempts });
      } else {
        updateScan(db, scanId, {
          status: "failed",
          stage: "failed",
          error: error.message,
          completedAt: new Date().toISOString(),
        });
        addEvent(db, scanId, "scan.failed", { reason: error.message });
      }
    }
  }

  function tick() {
    while (express < EXPRESS_LANES) {
      const job = claimJob(db, ["page.content"]);
      if (!job) break;
      express++;
      run(job).finally(() => {
        express--;
        schedule(0);
      });
    }
    while (active < max) {
      const job = claimJob(db, ["page.content", "scan.analyze", "scan.crawl", "page.thumbnails"]);
      if (!job) break;
      active++;
      run(job).finally(() => {
        active--;
        schedule(0);
      });
    }
    schedule(pollMs);
  }

  globalThis.__siteworldRunner = {
    kick: () => schedule(0),
    stop: () => {
      stopped = true;
      clearTimeout(timer);
      globalThis.__siteworldRunner = null;
    },
    get active() {
      return active + express;
    },
  };
  schedule(0);
  return globalThis.__siteworldRunner;
}
