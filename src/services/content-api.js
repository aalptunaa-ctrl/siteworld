/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { apiClient } from "./api-client.js";

/** Page content models for building interiors (see server/services/content-service.js). */
const contentSchema = z
  .object({
    status: z.enum(["missing", "queued", "running", "ready", "failed"]),
    url: z.string().optional(),
    model: z.any().nullable().optional(),
    error: z.string().nullable().optional(),
  })
  .passthrough();

const base = (scanId, pageId) => `scans/${encodeURIComponent(scanId)}/pages/${encodeURIComponent(pageId)}`;

export const contentApi = {
  get: (scanId, pageId, signal) =>
    apiClient.request(`${base(scanId, pageId)}/content`, contentSchema, { signal }),
  request: (scanId, pageId, retry = false) =>
    apiClient.request(`${base(scanId, pageId)}/content`, contentSchema, { method: "POST", body: { retry } }),
  /** Same-origin URL of an image in the page's content model (for WebGL textures). */
  mediaUrl: (scanId, pageId, src) => `/api/${base(scanId, pageId)}/media?u=${encodeURIComponent(src)}`,
  artifactUrl: (scanId, id) => `/api/scans/${encodeURIComponent(scanId)}/artifacts/${encodeURIComponent(id)}`,
};

const thumbnailsSchema = z.object({
  ready: z.record(z.string(), z.string()),
  pending: z.array(z.string()),
  failed: z.array(z.string()),
});

/** Billboard snapshots, captured on demand (see server/services/thumbnail-service.js). */
export const thumbnailApi = {
  get: (scanId, signal) =>
    apiClient.request(`scans/${encodeURIComponent(scanId)}/thumbnails`, thumbnailsSchema, { signal }),
  request: (scanId, pageIds) =>
    apiClient.request(`scans/${encodeURIComponent(scanId)}/thumbnails`, thumbnailsSchema, {
      method: "POST",
      body: { pageIds },
    }),
};
