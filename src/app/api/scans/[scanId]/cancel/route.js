/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { assertSameOrigin, handle, ok } from "@/server/http/respond.js";
import { cancelScan } from "@/server/services/scan-service.js";

/** POST /api/scans/:scanId/cancel */
export const POST = handle(async (request, { params }) => {
  assertSameOrigin(request);
  const { scanId } = await params;
  return ok(cancelScan(scanId));
});
