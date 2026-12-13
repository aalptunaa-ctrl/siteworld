/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Website / page vocabulary shared by the crawler (later phases), the demo
 * fixtures and the world engine.
 *
 * @typedef {import("./common.js").DataSource} DataSource
 * @typedef {import("./common.js").IsoDateString} IsoDateString
 */

/**
 * Page classification. Deterministic URL rules produce these first; AI
 * classification (later phase) may refine them but is stored separately.
 */
export const pageTypes = /** @type {const} */ ([
  "homepage",
  "category",
  "product",
  "article",
  "landing",
  "documentation",
  "support",
  "contact",
  "account",
  "utility",
  "unknown",
]);
/** @typedef {typeof pageTypes[number]} PageType */

export const healthStatuses = /** @type {const} */ (["healthy", "warning", "critical", "unknown"]);
/** @typedef {typeof healthStatuses[number]} HealthStatus */

export const linkTypes = /** @type {const} */ (["navigation", "content", "footer", "breadcrumb", "other"]);
/** @typedef {typeof linkTypes[number]} LinkType */

export const issueSeverities = /** @type {const} */ (["critical", "serious", "moderate", "minor"]);
/** @typedef {typeof issueSeverities[number]} IssueSeverity */

export const issueCategories = /** @type {const} */ ([
  "technical",
  "seo",
  "http",
  "links",
  "metadata",
  "structure",
  "accessibility",
  "performance",
  "security",
  "mobile",
  "content",
  "ux",
]);
/** @typedef {typeof issueCategories[number]} IssueCategory */

/**
 * @typedef {object} PageMetrics
 * @property {import("./common.js").Measured<number>} wordCount
 * @property {import("./common.js").Measured<number>} headingCount
 * @property {import("./common.js").Measured<number>} imageCount
 * @property {import("./common.js").Measured<number>} responseTimeMs
 * @property {import("./common.js").Measured<number>} accessibilityScore 0–100, automated checks only — never a compliance claim.
 * @property {import("./common.js").Measured<number>} performanceScore 0–100, from a real performance measurement.
 */

/**
 * A crawled (or demo) page — the crawler's output and the graph builder's input.
 *
 * @typedef {object} Page
 * @property {string} id
 * @property {string} url
 * @property {string | null} title
 * @property {string | null} description
 * @property {number | null} statusCode HTTP status of the final response; null if the request never completed.
 * @property {number | null} contentLength
 * @property {string | null} language
 * @property {PageMetrics} metrics
 * @property {{ id: string, heading: string, kind: "header" | "content" | "footer", wordCount: number, imageCount: number, linkIds: string[] }[]} [sections]
 *   Page structure from the DOM: header/nav landmark, one section per H2 in <main>, footer landmark.
 * @property {DataSource} source
 */

/**
 * @typedef {object} PageLink
 * @property {string} id
 * @property {string} sourcePageId
 * @property {string | null} targetPageId Null when the target was not crawled.
 * @property {string} targetUrl
 * @property {string | null} anchorText
 * @property {LinkType} linkType
 */

/**
 * @typedef {object} PageIssue
 * @property {string} id
 * @property {string} pageId
 * @property {IssueCategory} category
 * @property {IssueSeverity} severity
 * @property {string} ruleId
 * @property {string} title
 * @property {string} description
 * @property {"rule" | "axe-core" | "lighthouse" | "ai"} detectedBy
 * @property {string | null} evidence
 */

/**
 * Everything a data source returns for one site — the hand-off into the graph builder.
 *
 * @typedef {object} SiteSnapshot
 * @property {string} siteId
 * @property {string} name
 * @property {string} rootUrl
 * @property {string} description
 * @property {IsoDateString} capturedAt
 * @property {Page[]} pages
 * @property {PageLink[]} links
 * @property {PageIssue[]} issues
 * @property {DataSource} source
 */
