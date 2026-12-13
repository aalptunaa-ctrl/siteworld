/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * The website as a directed graph — the hand-off between the data source and
 * the world-generation engine. Nothing here knows about Three.js.
 *
 * @typedef {import("./website.js").PageType} PageType
 * @typedef {import("./website.js").HealthStatus} HealthStatus
 */

/**
 * @typedef {object} PageNode
 * @property {string} id
 * @property {string} url
 * @property {string} normalizedUrl
 * @property {string | null} title
 * @property {PageType} pageType
 * @property {string} districtId
 * @property {number | null} depth Link-hops from the root (BFS); null when unreachable.
 * @property {number} importance Normalized 0–1 importance score.
 * @property {number} pageRank Raw PageRank (sums to 1 across the graph).
 * @property {number | null} contentSize Word count when measured.
 * @property {number} inDegree
 * @property {number} outDegree
 * @property {number | null} statusCode
 * @property {HealthStatus} health
 * @property {boolean} isOrphan No incoming internal links from other pages.
 * @property {string | null} parentId BFS parent (the page that first links here).
 * @property {import("./website.js").PageMetrics} metrics
 * @property {PageSection[]} sections Page structure; empty when the scan didn't capture it.
 * @property {import("./website.js").PageIssue[]} issues
 * @property {import("./common.js").DataSource} source
 */

/**
 * A part of a page: the header/menu, one content section per H2, or the
 * footer. In the 3D world each section is a room; each link is a door.
 *
 * @typedef {object} PageSection
 * @property {string} id
 * @property {string} heading
 * @property {"header" | "content" | "footer"} kind
 * @property {number} wordCount
 * @property {number} imageCount
 * @property {{ linkId: string, targetPageId: string | null, targetUrl: string, anchorText: string | null, linkType: import("./website.js").LinkType, isBroken: boolean }[]} links
 */

/**
 * @typedef {object} PageEdge
 * @property {string} id
 * @property {string} sourcePageId
 * @property {string} targetPageId
 * @property {import("./website.js").LinkType} linkType
 * @property {string | null} anchorText
 * @property {boolean} isBroken Target responded with an error status.
 */

/**
 * @typedef {object} DistrictDefinition
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {string} colorKey Palette key from `config/theme.js`.
 * @property {string[]} pageIds
 * @property {boolean} isFallback Pages landed here because no rule classified them confidently.
 */

/**
 * @typedef {object} WebsiteGraph
 * @property {string} siteId
 * @property {string} name
 * @property {string} rootUrl
 * @property {string} rootPageId
 * @property {PageNode[]} nodes
 * @property {PageEdge[]} edges
 * @property {DistrictDefinition[]} districts
 * @property {import("./common.js").DataSource} source
 * @property {import("./common.js").IsoDateString} capturedAt
 */

export {};
