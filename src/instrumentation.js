/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Starts the background job runner when a Node.js server starts (not during
 * `next build`, and not in the edge runtime). Interrupted scans are re-queued
 * and continue from their saved frontier. Housekeeping (retention, storage
 * cap) runs hourly when configured.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { ensureRunner } = await import("./server/queue/runner.js");
  ensureRunner();
  const { startMaintenance } = await import("./server/maintenance/retention.js");
  startMaintenance();
}
