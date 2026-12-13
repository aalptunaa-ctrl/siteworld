/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useQuery } from "@tanstack/react-query";

import { configApi } from "@/services/config-api";

/** Demo limits and the bot-check key; fetched once per session. */
export function usePublicConfig() {
  return useQuery({
    queryKey: ["public-config"],
    queryFn: ({ signal }) => configApi.get(signal),
    staleTime: Infinity,
  });
}
