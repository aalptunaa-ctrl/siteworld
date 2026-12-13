/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { handle, ok } from "@/server/http/respond.js";
import { getFindings } from "@/server/services/analysis-service.js";

/** GET /api/scans/:scanId/findings?category=&severity=&pageId=&q= */
export const GET = handle(async (request, { params }) => {
  const { scanId } = await params;
  const sp = new URL(request.url).searchParams;
  const query = Object.fromEntries([...sp.entries()].filter(([, v]) => v !== ""));
  return ok(getFindings(scanId, query));
});
