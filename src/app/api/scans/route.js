/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { connection } from "next/server";

import { AppError } from "@/lib/errors.js";
import { clientIp } from "@/server/http/client-ip.js";
import { requestInfo } from "@/server/http/request-info.js";
import { assertSameOrigin, handle, ok, rateLimit } from "@/server/http/respond.js";
import { recentScans, startScan } from "@/server/services/scan-service.js";

/**
 * GET /api/scans — recent scans; `?ids=a,b` for specific ones (the visitor's
 * own). In demo mode only the `ids` form returns anything.
 */
export const GET = handle(async (request) => {
  await connection();
  const raw = new URL(request.url).searchParams.get("ids");
  const ids = raw === null ? undefined : raw.split(",").filter(Boolean);
  return ok(recentScans({ ids }));
});

/** POST /api/scans { url, limits?, turnstileToken? } — validate and queue a new scan. */
export const POST = handle(async (request) => {
  assertSameOrigin(request);
  if (!rateLimit(request, { key: "scan:create", limit: 6, windowMs: 60_000 })) {
    throw new AppError("rate_limited", "Too many scans started. Wait a minute and try again.", {
      status: 429,
    });
  }
  const body = await request.json().catch(() => {
    throw new AppError("bad_request", "Send a JSON body.", { status: 400 });
  });
  return ok(await startScan(body, { ip: clientIp(request), visitor: requestInfo(request) }), { status: 201 });
});
