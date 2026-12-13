/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { connection } from "next/server";

import { AppError } from "@/lib/errors.js";
import { handle } from "@/server/http/respond.js";
import { getArtifactFile } from "@/server/services/analysis-service.js";

/** GET /api/scans/:scanId/artifacts/:artifactId — a screenshot taken during analysis. */
export const GET = handle(async (_request, { params }) => {
  await connection();
  const { scanId, artifactId } = await params;
  const file = getArtifactFile(scanId, artifactId);
  if (!file) throw new AppError("not_found", "This screenshot doesn't exist.", { status: 404 });
  return new Response(file.body, {
    headers: {
      "content-type": file.artifact.mime,
      "content-length": String(file.body.length),
      // Ids are unique per analysis run; a re-run creates new ids.
      "cache-control": "private, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
});
