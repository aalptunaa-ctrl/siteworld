/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { deriveHealth, sortIssues } from "@/features/analysis/rules.js";
import { hasValue } from "@/types/common.js";

import { bfs, findOrphans, pageRank } from "./algorithms.js";
import { classifyPage, districtCatalog, districtOrder } from "./classify.js";
import { normalizeUrl } from "./url.js";

/**
 * Site-wide template links (menus, footers) appear on every page, so they say
 * less about a page's importance than a link written into content. They still
 * count — just with less weight in PageRank.
 */
const URL_SECTION_COLORS = ["section0", "section1", "section2", "section3", "section4", "section5"];

function sectionName(segment) {
  const words = decodeURIComponent(segment).replace(/[-_]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Section";
}

const LINK_WEIGHTS = { content: 1, breadcrumb: 0.6, navigation: 0.3, footer: 0.15, other: 0.5 };

/**
 * Turn a site snapshot (crawler output or demo fixture) into a WebsiteGraph:
 * normalized nodes, de-duplicated internal edges, BFS depth, PageRank,
 * importance, classification, districts and health.
 *
 * Pure and deterministic: the same snapshot always yields the same graph.
 *
 * @param {import("@/types/website.js").SiteSnapshot} snapshot
 * @returns {import("@/types/graph.js").WebsiteGraph}
 */
export function buildWebsiteGraph(snapshot) {
  const rootUrl = normalizeUrl(snapshot.rootUrl);
  if (!rootUrl) throw new Error(`Invalid root URL: ${snapshot.rootUrl}`);

  // ── Nodes: one per normalized URL (first page wins on duplicates) ───────
  const pages = [];
  const idByNormalized = new Map();
  const canonicalId = new Map();
  for (const page of snapshot.pages) {
    const normalized = normalizeUrl(page.url);
    if (!normalized) continue;
    const existing = idByNormalized.get(normalized);
    if (existing) {
      canonicalId.set(page.id, existing);
      continue;
    }
    idByNormalized.set(normalized, page.id);
    canonicalId.set(page.id, page.id);
    pages.push({ page, normalized });
  }

  const rootPageId = idByNormalized.get(rootUrl);
  if (!rootPageId) throw new Error("The snapshot does not contain its root page.");

  const nodeIds = pages.map(({ page }) => page.id);
  const statusById = new Map(pages.map(({ page }) => [page.id, page.statusCode]));

  // ── Edges: internal, non-self, one per (source, target) pair ────────────
  const edges = [];
  const edgeKeys = new Set();
  const out = new Map(nodeIds.map((id) => [id, []]));
  const weights = new Map(nodeIds.map((id) => [id, []]));
  const incoming = new Map(nodeIds.map((id) => [id, []]));
  for (const link of snapshot.links) {
    if (!link.targetPageId) continue;
    const source = canonicalId.get(link.sourcePageId);
    const target = canonicalId.get(link.targetPageId);
    if (!source || !target || source === target) continue;
    const key = `${source}→${target}`;
    if (edgeKeys.has(key)) continue;
    edgeKeys.add(key);
    const targetStatus = statusById.get(target);
    edges.push({
      id: `e:${key}`,
      sourcePageId: source,
      targetPageId: target,
      linkType: link.linkType,
      anchorText: link.anchorText,
      isBroken: targetStatus !== null && targetStatus >= 400,
    });
    out.get(source).push(target);
    weights.get(source).push(LINK_WEIGHTS[link.linkType] ?? 1);
    incoming.get(target).push(source);
  }

  // ── Structure ───────────────────────────────────────────────────────────
  const { depth, parent } = bfs(nodeIds, out, rootPageId);
  const rank = pageRank(nodeIds, out, { weights });
  const orphans = new Set(findOrphans(nodeIds, out, rootPageId));

  const childPaths = new Set();
  for (const { normalized } of pages) {
    const url = new URL(normalized);
    const parts = url.pathname.split("/").filter(Boolean);
    for (let i = 1; i < parts.length; i++) childPaths.add(`${url.origin}/${parts.slice(0, i).join("/")}`);
  }

  // Page structure: sections with their links resolved to graph pages.
  const linkById = new Map(snapshot.links.map((l) => [l.id, l]));
  const resolveSections = (page) =>
    (page.sections ?? []).map((section) => ({
      id: section.id,
      heading: section.heading,
      kind: section.kind,
      wordCount: section.wordCount,
      imageCount: section.imageCount,
      links: section.linkIds
        .map((linkId) => linkById.get(linkId))
        .filter(Boolean)
        .map((link) => {
          const target = link.targetPageId ? (canonicalId.get(link.targetPageId) ?? null) : null;
          const status = target ? statusById.get(target) : null;
          return {
            linkId: link.id,
            targetPageId: target === canonicalId.get(link.sourcePageId) ? null : target,
            targetUrl: link.targetUrl,
            anchorText: link.anchorText,
            linkType: link.linkType,
            isBroken: status !== null && status !== undefined && status >= 400,
          };
        })
        .filter((l) => l.targetPageId !== null || l.targetUrl),
    }));

  const issuesByPage = new Map();
  for (const issue of snapshot.issues ?? []) {
    const id = canonicalId.get(issue.pageId);
    if (!id) continue;
    const list = issuesByPage.get(id) ?? [];
    list.push(issue);
    issuesByPage.set(id, list);
  }

  // ── Importance: PageRank-led, tempered by depth and inbound links ───────
  // PageRank is log-scaled across non-root pages so a dominant homepage
  // doesn't compress everything else into the same band.
  const logRanks = nodeIds.filter((id) => id !== rootPageId).map((id) => Math.log(rank.get(id)));
  const minLog = Math.min(...logRanks);
  const logRange = Math.max(...logRanks) - minLog || 1;
  const maxIn = Math.max(1, ...[...incoming.values()].map((l) => l.length));

  const nodes = pages.map(({ page, normalized }) => {
    const { districtId, pageType } = classifyPage(normalized, {
      isRoot: page.id === rootPageId,
      hasChildren: childPaths.has(normalized),
    });
    const d = depth.get(page.id);
    const pr = rank.get(page.id) ?? 0;
    const inDegree = incoming.get(page.id).length;
    const depthScore = d === null ? 0 : 1 / (1 + d);
    const importance =
      page.id === rootPageId
        ? 1
        : clamp01(
            0.92 *
              (0.6 * ((Math.log(pr) - minLog) / logRange) + 0.25 * depthScore + 0.15 * (inDegree / maxIn)),
          );
    const issues = sortIssues(issuesByPage.get(page.id) ?? []);
    return {
      id: page.id,
      url: page.url,
      normalizedUrl: normalized,
      title: page.title,
      description: page.description ?? null,
      pageType,
      districtId,
      depth: d,
      importance,
      pageRank: pr,
      contentSize: hasValue(page.metrics.wordCount) ? page.metrics.wordCount.value : null,
      inDegree,
      outDegree: out.get(page.id).length,
      statusCode: page.statusCode,
      health: deriveHealth(page.statusCode, issues),
      isOrphan: orphans.has(page.id),
      parentId: parent.get(page.id),
      metrics: page.metrics,
      contentLength: page.contentLength ?? null,
      thumbnail: page.thumbnail ?? null,
      sections: resolveSections(page),
      analysis: page.analysis ?? null,
      issues,
      source: page.source,
    };
  });

  // ── Districts in a stable order; empty ones are dropped ─────────────────
  // Pages no rule recognized are grouped by their first URL segment when
  // that section has at least two pages (e.g. /catalogue/… → "Catalogue").
  // This is the site's own URL structure, not a guess; single strays stay in "Other".
  const sectionGroups = new Map();
  for (const n of nodes) {
    if (n.districtId !== "other") continue;
    const seg = new URL(n.normalizedUrl).pathname.split("/").filter(Boolean)[0]?.toLowerCase();
    if (!seg) continue;
    const list = sectionGroups.get(seg) ?? [];
    list.push(n);
    sectionGroups.set(seg, list);
  }
  const urlSections = [...sectionGroups.entries()]
    .filter(([, list]) => list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, URL_SECTION_COLORS.length);
  urlSections.forEach(([seg, list], i) => {
    for (const n of list) n.districtId = `section:${seg}`;
    urlSections[i] = {
      id: `section:${seg}`,
      name: sectionName(seg),
      description: `Pages under /${seg}/ — grouped by URL path because no content rule matched.`,
      colorKey: URL_SECTION_COLORS[i],
    };
  });

  const districts = [
    ...districtOrder.filter((id) => id !== "other").map((id) => ({ id, ...districtCatalog[id] })),
    ...urlSections,
    { id: "other", ...districtCatalog.other },
  ]
    .map((d) => ({
      ...d,
      pageIds: nodes.filter((n) => n.districtId === d.id).map((n) => n.id),
      isFallback: d.id === "other",
    }))
    .filter((d) => d.pageIds.length > 0);

  return {
    siteId: snapshot.siteId,
    name: snapshot.name,
    rootUrl,
    rootPageId,
    nodes,
    edges,
    districts,
    source: snapshot.source,
    capturedAt: snapshot.capturedAt,
    // Site-level data the city shows when present; never filled in when absent.
    technologies: snapshot.technologies ?? [],
    traffic: snapshot.traffic ?? null,
  };
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

/**
 * Lookup helpers for a built graph, memoized per graph object.
 * @param {import("@/types/graph.js").WebsiteGraph} graph
 */
export function indexGraph(graph) {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const outgoing = new Map(graph.nodes.map((n) => [n.id, []]));
  const incomingEdges = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const edge of graph.edges) {
    outgoing.get(edge.sourcePageId)?.push(edge);
    incomingEdges.get(edge.targetPageId)?.push(edge);
  }
  const districtById = new Map(graph.districts.map((d) => [d.id, d]));
  return { nodeById, outgoing, incoming: incomingEdges, districtById };
}
