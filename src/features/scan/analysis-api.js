/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { apiClient } from "@/services/api-client";

const scoreSchema = z
  .object({
    score: z.number().nullable(),
    status: z.string(),
    reason: z.string().nullable().optional(),
    source: z.string().optional(),
  })
  .passthrough()
  .nullable();

export const analysisSchema = z
  .object({
    analyzed: z.boolean(),
    stage: z.string(),
    health: scoreSchema,
    categories: z.record(z.string(), scoreSchema),
    counts: z.object({
      bySeverity: z.record(z.string(), z.number()),
      byCategory: z.record(z.string(), z.object({ total: z.number() }).passthrough()),
    }),
    audits: z.record(
      z.string(),
      z.object({ available: z.boolean(), reason: z.string().nullable().optional() }),
    ),
    scoring: z.object({
      version: z.number(),
      weights: z.record(z.string(), z.number()),
      deductions: z.record(z.string(), z.number()),
    }),
  })
  .passthrough();

export const findingSchema = z
  .object({
    id: z.string(),
    pageId: z.string().nullable(),
    category: z.string(),
    ruleId: z.string(),
    severity: z.enum(["critical", "serious", "moderate", "minor"]),
    title: z.string(),
    description: z.string(),
    recommendation: z.string().nullable(),
    evidence: z.any(),
    source: z.string(),
    detectedBy: z.string(),
    confidence: z.number(),
    needsReview: z.boolean(),
    wcag: z.array(z.string()).nullable(),
    pageUrl: z.string().nullable(),
    pageTitle: z.string().nullable(),
  })
  .passthrough();

export const analysisApi = {
  summary: (id, signal) =>
    apiClient.request(`scans/${encodeURIComponent(id)}/analysis`, analysisSchema, { signal }),
  findings: (id, filters, signal) => {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
    return apiClient.request(
      `scans/${encodeURIComponent(id)}/findings${qs ? `?${qs}` : ""}`,
      z.array(findingSchema),
      { signal },
    );
  },
};
