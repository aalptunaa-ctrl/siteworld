/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { connection } from "next/server";

import { handle } from "@/server/http/respond.js";
import { fetchPageMedia } from "@/server/services/content-service.js";

/** GET ?u=<image url> — an image from the page's content model, served same-origin for WebGL. */
export const GET = handle(async (request, { params }) => {
  await connection();
  const { scanId, pageId } = await params;
  const u = new URL(request.url).searchParams.get("u");
  const { body, type } = await fetchPageMedia(scanId, pageId, { u });
  return new Response(body, {
    headers: {
      "content-type": type,
      "cache-control": "private, max-age=86400",
      "x-content-type-options": "nosniff",
      // SVGs from other sites must not run scripts in our origin.
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
});
