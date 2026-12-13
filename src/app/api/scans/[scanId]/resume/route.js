/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { assertSameOrigin, handle, ok } from "@/server/http/respond.js";
import { resumeScan } from "@/server/services/scan-service.js";

/** POST /api/scans/:scanId/resume — continue from the saved frontier. */
export const POST = handle(async (request, { params }) => {
  assertSameOrigin(request);
  const { scanId } = await params;
  return ok(resumeScan(scanId));
});
