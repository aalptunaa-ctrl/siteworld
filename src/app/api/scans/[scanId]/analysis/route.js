/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { handle, ok } from "@/server/http/respond.js";
import { getAnalysisSummary } from "@/server/services/analysis-service.js";

/** GET /api/scans/:scanId/analysis — scores, coverage and finding counts. */
export const GET = handle(async (_request, { params }) => {
  const { scanId } = await params;
  return ok(getAnalysisSummary(scanId));
});
