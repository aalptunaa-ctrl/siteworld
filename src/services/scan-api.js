/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { apiClient } from "./api-client.js";

/** Client for the scan API. Schemas check the fields the UI relies on. */
const progress = z.object({
  discoveredPages: z.number(),
  processedPages: z.number(),
  failedPages: z.number(),
  skippedPages: z.number(),
  renderedPages: z.number(),
  currentUrl: z.string().nullable(),
});

export const scanSchema = z
  .object({
    id: z.string(),
    host: z.string(),
    status: z.enum(["queued", "running", "completed", "failed", "cancelled"]),
    stage: z.string(),
    requestedUrl: z.string(),
    rootUrl: z.string().nullable(),
    limits: z.object({ maxPages: z.number(), maxDepth: z.number() }).passthrough(),
    progress,
    robots: z.object({ state: z.string(), status: z.number().nullable() }).passthrough().nullable(),
    sitemaps: z.object({ added: z.number() }).passthrough().nullable(),
    error: z.string().nullable(),
    createdAt: z.string(),
    startedAt: z.string().nullable(),
    completedAt: z.string().nullable(),
    source: z.literal("scan"),
  })
  .passthrough();

export const scanApi = {
  start: (url, { limits, turnstileToken } = {}) =>
    apiClient.request("scans", scanSchema, {
      method: "POST",
      body: { url, ...(limits ? { limits } : {}), ...(turnstileToken ? { turnstileToken } : {}) },
    }),
  get: (id, signal) => apiClient.request(`scans/${encodeURIComponent(id)}`, scanSchema, { signal }),
  /** Recent scans; with `ids`, only those (the visitor's own on the public demo). */
  list: (signal, ids) =>
    apiClient.request(
      ids ? `scans?ids=${ids.map(encodeURIComponent).join(",")}` : "scans",
      z.array(scanSchema),
      { signal },
    ),
  cancel: (id) =>
    apiClient.request(`scans/${encodeURIComponent(id)}/cancel`, scanSchema, { method: "POST", body: {} }),
  resume: (id) =>
    apiClient.request(`scans/${encodeURIComponent(id)}/resume`, scanSchema, { method: "POST", body: {} }),
  snapshot: (id, signal) =>
    apiClient.request(
      `scans/${encodeURIComponent(id)}/snapshot`,
      z.object({ pages: z.array(z.any()) }).passthrough(),
      { signal },
    ),
  /** Live events via SSE. Returns an unsubscribe function. */
  subscribe(id, onEvent) {
    const source = new EventSource(`/api/scans/${encodeURIComponent(id)}/events`);
    const handler = (e) => {
      try {
        onEvent(JSON.parse(e.data));
      } catch {
        // ignore malformed events
      }
    };
    const types = [
      "scan.queued",
      "scan.started",
      "scan.resumed",
      "scan.stage",
      "scan.progress",
      "scan.limit",
      "scan.retrying",
      "scan.cancelling",
      "scan.completed",
      "scan.failed",
      "scan.cancelled",
      "page.discovered",
      "page.scanned",
      "page.failed",
      "page.skipped",
      "analysis.rules",
      "analysis.audit",
      "analysis.audits-unavailable",
    ];
    for (const t of types) source.addEventListener(t, handler);
    return () => source.close();
  },
};

export const isScanWorldId = (id) => /^scn_[\w-]{6,40}$/.test(id);
