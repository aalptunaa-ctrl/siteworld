/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { siteConfig } from "@/config/site.js";

/**
 * Public (browser-safe) environment. Server-only secrets get their own
 * server module in the backend phase and are never prefixed NEXT_PUBLIC_.
 *
 * Next.js inlines NEXT_PUBLIC_* at build time only when accessed literally,
 * so each variable is read by name below.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default(siteConfig.defaultUrl),
  NEXT_PUBLIC_API_BASE_URL: z
    .string()
    .default("/api")
    .refine((value) => value.startsWith("/") || /^https?:\/\//.test(value), {
      message: "Must be a path starting with / or an http(s) URL",
    }),
});

/** @param {Record<string, string | undefined>} raw */
export function parsePublicEnv(raw) {
  const result = publicEnvSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid public environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const publicEnv = parsePublicEnv({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || undefined,
});
