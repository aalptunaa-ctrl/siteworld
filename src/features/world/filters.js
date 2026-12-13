/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { hasValue } from "@/types/common.js";

import { pageScore } from "./encoding.js";

/**
 * Pure filtering and search over graph nodes — shared by the 3D scene (to
 * dim buildings), the search box and the 2D fallback map.
 */

export function hasActiveFilters(filters) {
  return (
    filters.districts.length > 0 ||
    filters.pageTypes.length > 0 ||
    filters.health.length > 0 ||
    filters.minImportance > 0 ||
    filters.maxDepth !== null ||
    filters.brokenLinksOnly ||
    Boolean(filters.scoreCategory)
  );
}

/**
 * @param {import("@/types/graph.js").PageNode} node
 * @param {typeof import("@/stores/world-store.js").emptyFilters} filters
 * @param {Set<string>} pagesWithBrokenLinks
 */
export function matchesFilters(node, filters, pagesWithBrokenLinks) {
  if (filters.districts.length > 0 && !filters.districts.includes(node.districtId)) return false;
  if (filters.pageTypes.length > 0 && !filters.pageTypes.includes(node.pageType)) return false;
  if (filters.health.length > 0 && !filters.health.includes(node.health)) return false;
  if (node.importance < filters.minImportance) return false;
  if (filters.maxDepth !== null && (node.depth === null || node.depth > filters.maxDepth)) return false;
  if (filters.brokenLinksOnly && !pagesWithBrokenLinks.has(node.id)) return false;
  if (filters.scoreCategory) {
    const score = pageScore(node, filters.scoreCategory);
    if (score === null || score > (filters.maxScore ?? 100)) return false;
  }
  return true;
}

/** Pages that link to a broken page, or are broken themselves. */
export function pagesWithBrokenLinks(graph) {
  const set = new Set();
  for (const edge of graph.edges) {
    if (edge.isBroken) {
      set.add(edge.sourcePageId);
      set.add(edge.targetPageId);
    }
  }
  return set;
}

/**
 * Rank nodes against a query by title, URL path, page type and district.
 * @returns {import("@/types/graph.js").PageNode[]}
 */
export function searchNodes(nodes, query, districtsById, limit = 8) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored = [];
  for (const node of nodes) {
    const title = (node.title ?? "").toLowerCase();
    let path;
    try {
      path = new URL(node.normalizedUrl).pathname.toLowerCase();
    } catch {
      path = node.url.toLowerCase();
    }
    const district = districtsById.get(node.districtId)?.name.toLowerCase() ?? "";
    let score = 0;
    if (title.startsWith(q)) score = 100;
    else if (title.includes(q)) score = 70;
    else if (path.includes(q)) score = 55;
    else if (node.pageType.includes(q)) score = 30;
    else if (district.includes(q)) score = 20;
    if (score > 0) scored.push({ node, score: score + node.importance * 10 });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.node.id.localeCompare(b.node.id))
    .slice(0, limit)
    .map((s) => s.node);
}

/** Score bands shared by the legend and the building colors. */
export function scoreBand(metric) {
  if (!hasValue(metric)) return "unknown";
  if (metric.value >= 90) return "good";
  if (metric.value >= 70) return "fair";
  return "poor";
}
