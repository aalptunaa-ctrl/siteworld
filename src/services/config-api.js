/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { apiClient } from "./api-client.js";

/** Deployment settings from GET /api/config (see server/demo/policy.js). */
export const publicConfigSchema = z.object({
  demo: z.boolean(),
  scansEnabled: z.boolean(),
  maxPages: z.number().nullable(),
  scansPerDay: z.number().nullable(),
  retentionDays: z.number().nullable(),
  turnstileSiteKey: z.string().nullable(),
  contactEmail: z.string().nullable(),
  repoUrl: z.string().nullable(),
  analyticsToken: z.string().nullable().default(null),
  featuredScans: z.array(z.string()).default([]),
});

export const configApi = {
  get: (signal) => apiClient.request("config", publicConfigSchema, { signal }),
};
