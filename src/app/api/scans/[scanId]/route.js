/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. MIT License. */

import { handle, ok } from "@/server/http/respond.js";
import { scanStatus } from "@/server/services/scan-service.js";

/** GET /api/scans/:scanId — status, stage and counters; a queued scan's place in line. */
export const GET = handle(async (_request, { params }) => {
  const { scanId } = await params;
  return ok(scanStatus(scanId));
});
