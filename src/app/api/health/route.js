/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { connection } from "next/server";

import { getDb } from "@/server/db/index.js";
import { handle, ok } from "@/server/http/respond.js";

/**
 * GET /api/health — for uptime monitors and the container health check.
 * 200 when the database answers; reports queue depth, nothing about scans.
 */
export const GET = handle(async () => {
  await connection();
  const db = getDb();
  const jobs = db
    .prepare(
      "SELECT status, COUNT(*) AS n FROM jobs WHERE type = 'scan.crawl' AND status IN ('queued', 'running') GROUP BY status",
    )
    .all();
  const count = (status) => jobs.find((j) => j.status === status)?.n ?? 0;
  return ok({
    status: "ok",
    uptimeSeconds: Math.round(process.uptime()),
    scans: { queued: count("queued"), running: count("running") },
  });
});
