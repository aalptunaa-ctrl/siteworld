/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { hasValue } from "@/types/common.js";

/**
 * Deterministic health rules. Every issue is produced from evidence present
 * in the snapshot — a rule that lacks the data it needs emits nothing rather
 * than guessing. AI never creates issues here.
 */

/**
 * @typedef {import("@/types/website.js").PageIssue & { wcag?: string[] }} RuleIssue
 */

const SLOW_RESPONSE_MS = 1200;

/** @param {import("@/types/website.js").SiteSnapshot} snapshot @returns {RuleIssue[]} */
export function analyzeSnapshot(snapshot) {
  const pagesById = new Map(snapshot.pages.map((p) => [p.id, p]));
  const rootId = snapshot.pages.find((p) => p.url === snapshot.rootUrl)?.id ?? null;
  const issues = [];
  const add = (page, issue) => issues.push({ id: `${issue.ruleId}:${page.id}`, pageId: page.id, ...issue });

  const titleCounts = new Map();
  for (const page of snapshot.pages) {
    if (page.title && isOk(page))
      titleCounts.set(page.title.trim(), (titleCounts.get(page.title.trim()) ?? 0) + 1);
  }

  const inbound = new Set();
  const brokenTargets = new Map();
  for (const link of snapshot.links) {
    if (!link.targetPageId || link.targetPageId === link.sourcePageId) continue;
    inbound.add(link.targetPageId);
    const target = pagesById.get(link.targetPageId);
    if (target && target.statusCode !== null && target.statusCode >= 400) {
      const list = brokenTargets.get(link.sourcePageId) ?? new Set();
      list.add(target.url);
      brokenTargets.set(link.sourcePageId, list);
    }
  }

  for (const page of snapshot.pages) {
    if (page.statusCode !== null && page.statusCode >= 400) {
      add(page, {
        category: "http",
        severity: "critical",
        ruleId: "http-error-status",
        title: `Returns HTTP ${page.statusCode}`,
        description: "The page responds with an error status, so visitors and search engines can't use it.",
        detectedBy: "rule",
        evidence: `HTTP ${page.statusCode} for ${page.url}`,
      });
      continue;
    }
    if (!isOk(page)) continue;

    const broken = brokenTargets.get(page.id);
    if (broken) {
      add(page, {
        category: "links",
        severity: "serious",
        ruleId: "broken-internal-link",
        title: `${broken.size} broken internal link${broken.size === 1 ? "" : "s"}`,
        description: "Links on this page lead to pages that return an error.",
        detectedBy: "rule",
        evidence: [...broken].join("\n"),
      });
    }

    if (!page.title?.trim()) {
      add(page, {
        category: "metadata",
        severity: "serious",
        ruleId: "missing-title",
        title: "Missing page title",
        description: "The page has no <title>, which browsers, tabs and search results rely on.",
        detectedBy: "rule",
        evidence: null,
      });
    } else if ((titleCounts.get(page.title.trim()) ?? 0) > 1) {
      add(page, {
        category: "metadata",
        severity: "moderate",
        ruleId: "duplicate-title",
        title: "Duplicate page title",
        description: "Another page uses the same title, making the two hard to tell apart.",
        detectedBy: "rule",
        evidence: page.title,
      });
    }

    if (!page.description?.trim()) {
      add(page, {
        category: "metadata",
        severity: "moderate",
        ruleId: "missing-meta-description",
        title: "Missing meta description",
        description: "Search results fall back to arbitrary page text without a description.",
        detectedBy: "rule",
        evidence: null,
      });
    }

    const h1 = page.metrics.h1Count;
    if (hasValue(h1) && h1.value === 0) {
      add(page, {
        category: "structure",
        severity: "moderate",
        ruleId: "missing-h1",
        title: "No H1 heading",
        description: "The page has no top-level heading describing its content.",
        detectedBy: "rule",
        evidence: null,
      });
    }

    const missingAlt = page.metrics.imagesMissingAlt;
    if (hasValue(missingAlt) && missingAlt.value > 0) {
      add(page, {
        category: "accessibility",
        severity: "serious",
        ruleId: "image-alt",
        title: `${missingAlt.value} image${missingAlt.value === 1 ? "" : "s"} without alt text`,
        description:
          "Images without a text alternative are invisible to screen-reader users. Decorative images need an empty alt attribute.",
        detectedBy: "rule",
        evidence: null,
        wcag: ["1.1.1"],
      });
    }

    const rt = page.metrics.responseTimeMs;
    if (hasValue(rt) && rt.value > SLOW_RESPONSE_MS) {
      add(page, {
        category: "performance",
        severity: "moderate",
        ruleId: "slow-response",
        title: "Slow server response",
        description: `The server took longer than ${SLOW_RESPONSE_MS} ms to respond.`,
        detectedBy: "rule",
        evidence: `${Math.round(rt.value)} ms`,
      });
    }

    if (page.id !== rootId && !inbound.has(page.id)) {
      add(page, {
        category: "structure",
        severity: "moderate",
        ruleId: "orphan-page",
        title: "Orphan page",
        description:
          "No other page links here, so visitors can only reach it from outside (sitemap, ads, bookmarks).",
        detectedBy: "rule",
        evidence: null,
      });
    }
  }

  return issues;
}

function isOk(page) {
  return page.statusCode !== null && page.statusCode >= 200 && page.statusCode < 400;
}

const SEVERITY_RANK = { critical: 3, serious: 2, moderate: 1, minor: 0 };

/** Order issues most-severe first. */
export function sortIssues(issues) {
  return [...issues].sort(
    (a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || a.id.localeCompare(b.id),
  );
}

/**
 * Health from status code + issues. A page without a status code has
 * "unknown" health — missing data is never reported as healthy.
 *
 * @returns {import("@/types/website.js").HealthStatus}
 */
export function deriveHealth(statusCode, issues) {
  if (statusCode === null) return "unknown";
  if (statusCode >= 400 || issues.some((i) => i.severity === "critical")) return "critical";
  if (issues.some((i) => i.severity === "serious" || i.severity === "moderate")) return "warning";
  return "healthy";
}
