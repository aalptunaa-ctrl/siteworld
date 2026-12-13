/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * axe-core results → findings. axe tags such as `wcag143` map to success
 * criterion 1.4.3; rules without a WCAG tag (best practices) carry no
 * criterion — none is invented. "Incomplete" results are things axe could
 * not decide automatically and are marked for manual review.
 */

const IMPACT_TO_SEVERITY = { critical: "critical", serious: "serious", moderate: "moderate", minor: "minor" };

export function wcagCriteria(tags) {
  return tags
    .map((t) => /^wcag(\d)(\d)(\d{1,2})$/.exec(t))
    .filter(Boolean)
    .map(([, a, b, c]) => `${a}.${b}.${c}`);
}

export function wcagLevel(tags) {
  if (tags.some((t) => /^wcag2\d?aaa$/.test(t))) return "AAA";
  if (tags.some((t) => /^wcag2\d?aa$/.test(t))) return "AA";
  if (tags.some((t) => /^wcag2\d?a$/.test(t))) return "A";
  return null;
}

export function axeFindings(pageId, url, result) {
  const make = (v, needsReview) => {
    const criteria = wcagCriteria(v.tags);
    return {
      pageId,
      category: "accessibility",
      ruleId: `axe:${v.id}`,
      severity: needsReview ? "minor" : (IMPACT_TO_SEVERITY[v.impact] ?? "moderate"),
      title: needsReview ? `Needs manual review: ${v.help}` : v.help,
      description: v.description,
      recommendation: `${v.nodes[0]?.summary?.split("\n").slice(1).join(" ").trim() || v.help} — rule guide: ${v.helpUrl}`,
      evidence: {
        url,
        items: v.nodes.map((n) => n.target),
        nodes: v.nodes,
        value: `${v.nodeCount} element${v.nodeCount === 1 ? "" : "s"}`,
        level: wcagLevel(v.tags),
        bestPractice: v.tags.includes("best-practice") && criteria.length === 0,
      },
      source: "measured",
      detectedBy: "axe-core",
      confidence: needsReview ? 0.4 : 0.95,
      needsReview,
      wcag: criteria.length ? criteria : null,
    };
  };
  return [...result.violations.map((v) => make(v, false)), ...result.incomplete.map((v) => make(v, true))];
}

/**
 * Page accessibility score from automated checks: 100 minus a deduction per
 * violated rule by impact (critical 15, serious 10, moderate 5, minor 2).
 * Manual-review items don't deduct. This is not a conformance level.
 */
export const A11Y_DEDUCTION = { critical: 15, serious: 10, moderate: 5, minor: 2 };
export function accessibilityScore(result) {
  const deduction = result.violations.reduce((sum, v) => sum + (A11Y_DEDUCTION[v.impact] ?? 5), 0);
  return Math.max(0, 100 - deduction);
}
