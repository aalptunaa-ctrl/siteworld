/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Scan lifecycle vocabulary. The backend that drives it arrives with the
 * crawler phase; the UI already speaks this contract.
 */

export const scanStages = /** @type {const} */ ([
  "queued",
  "initializing",
  "discovering",
  "crawling",
  "analyzing",
  "building-graph",
  "generating-world",
  "completed",
  "failed",
  "cancelled",
]);
/** @typedef {typeof scanStages[number]} ScanStage */

export const terminalScanStages = /** @type {const} */ (["completed", "failed", "cancelled"]);

/**
 * Live scan event types. Each event carries a monotonic `seq` so the client
 * can drop duplicates and detect gaps after reconnecting.
 */
export const scanEventTypes = /** @type {const} */ ([
  "scan.started",
  "scan.stage",
  "scan.progress",
  "page.discovered",
  "page.scanned",
  "page.failed",
  "link.discovered",
  "world.updated",
  "scan.completed",
  "scan.failed",
]);

/**
 * @typedef {object} ScanLimits
 * @property {number} maxPages
 * @property {number} maxDepth
 * @property {number} maxDurationMs
 * @property {number} requestTimeoutMs
 * @property {number} concurrency
 */
