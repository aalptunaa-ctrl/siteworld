/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { connection } from "next/server";

import { assertSameOrigin, handle, ok } from "@/server/http/respond.js";
import { getPageContent, requestPageContent } from "@/server/services/content-service.js";

/** GET — the page's content model (or its extraction status). */
export const GET = handle(async (_request, { params }) => {
  await connection();
  const { scanId, pageId } = await params;
  return ok(getPageContent(scanId, pageId));
});

/** POST { retry?: boolean } — extract the page's content (background job). */
export const POST = handle(async (request, { params }) => {
  assertSameOrigin(request);
  const { scanId, pageId } = await params;
  const body = await request.json().catch(() => ({}));
  return ok(requestPageContent(scanId, pageId, { retry: body?.retry === true }), { status: 202 });
});
