/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { handle, ok } from "@/server/http/respond.js";
import { getScanSnapshot } from "@/server/services/scan-service.js";

/** GET /api/scans/:scanId/snapshot — pages, links, sections and rule findings for the world. */
export const GET = handle(async (_request, { params }) => {
  const { scanId } = await params;
  return ok(getScanSnapshot(scanId));
});
