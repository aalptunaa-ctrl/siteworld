/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";

import { contentApi } from "@/services/content-api";

import { planBuilding, structureModel } from "../engine/floor-plan.js";

/**
 * The building of one page: its content model (extracted on demand from the
 * rendered page, for scans) and the floor plan built from it. Demo pages and
 * pages whose extraction isn't ready use the crawler's structure only — no
 * content is ever filled in.
 */
export function useBuilding(node, scanId) {
  const isScan = node?.source === "scan" && Boolean(scanId);
  const queryClient = useQueryClient();
  const key = ["page-content", scanId, node?.id];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => contentApi.get(scanId, node.id, signal),
    enabled: isScan,
    refetchInterval: (q) => (["queued", "running"].includes(q.state.data?.status) ? 1500 : false),
  });
  // First visit: ask the server to read the page.
  const asked = useRef(new Set());
  useEffect(() => {
    if (!isScan || query.data?.status !== "missing" || asked.current.has(node.id)) return;
    asked.current.add(node.id);
    contentApi.request(scanId, node.id).then((data) => queryClient.setQueryData(key, data));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key is derived from these
  }, [isScan, query.data?.status, node?.id, scanId, queryClient]);

  const status = !isScan ? "demo" : (query.data?.status ?? "loading");
  const model = useMemo(() => {
    if (!node) return null;
    if (status === "ready" && query.data?.model) return query.data.model;
    return structureModel(node);
  }, [node, status, query.data]);
  const building = useMemo(() => (model ? planBuilding(model) : null), [model]);

  const retry = async () => {
    const data = await contentApi.request(scanId, node.id, true);
    queryClient.setQueryData(key, data);
  };
  return { status, model, building, error: query.data?.error ?? null, retry, isScan };
}
