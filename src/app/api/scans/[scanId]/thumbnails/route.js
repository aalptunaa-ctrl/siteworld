/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { connection } from "next/server";

import { assertSameOrigin, handle, ok } from "@/server/http/respond.js";
import { getThumbnails, requestThumbnails } from "@/server/services/thumbnail-service.js";

/** GET — billboard snapshots: ready (pageId → artifact id), pending and failed page ids. */
export const GET = handle(async (_request, { params }) => {
  await connection();
  const { scanId } = await params;
  return ok(getThumbnails(scanId));
});

/** POST { pageIds } — capture snapshots for pages that have none (background job). */
export const POST = handle(async (request, { params }) => {
  assertSameOrigin(request);
  const { scanId } = await params;
  const body = await request.json().catch(() => ({}));
  return ok(requestThumbnails(scanId, body), { status: 202 });
});
