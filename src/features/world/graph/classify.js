/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { districtColors } from "@/config/theme.js";

import { pathSegments } from "./url.js";

/**
 * Deterministic page classification from URL structure. AI classification
 * (a later phase) may refine this, but is stored separately and never
 * replaces these results silently.
 */

/** @type {Record<string, { name: string, description: string, colorKey: string }>} */
export const districtCatalog = {
  main: {
    name: "Main District",
    description: "The homepage and company pages — the city center.",
    colorKey: "main",
  },
  products: {
    name: "Products District",
    description: "Product catalog, categories and pricing.",
    colorKey: "products",
  },
  content: {
    name: "Content District",
    description: "Blog posts, stories, news and editorial guides.",
    colorKey: "content",
  },
  docs: {
    name: "Documentation District",
    description: "Manuals, documentation and reference material.",
    colorKey: "docs",
  },
  support: {
    name: "Support District",
    description: "Help center, FAQ and customer service pages.",
    colorKey: "support",
  },
  utility: {
    name: "Utility District",
    description: "Legal, account, cart and search pages.",
    colorKey: "utility",
  },
  other: {
    name: "Other Pages",
    description: "Pages no URL rule could classify confidently. Shown separately rather than guessed.",
    colorKey: "other",
  },
};

/** District order used for stable layouts and legends. */
export const districtOrder = ["main", "products", "content", "docs", "support", "utility", "other"];

/** First path segment → district. Order matters only for readability. */
const SEGMENT_DISTRICTS = {
  about: "main",
  company: "main",
  careers: "main",
  jobs: "main",
  team: "main",
  press: "main",
  contact: "main",
  promo: "main",
  campaign: "main",
  lp: "main",
  products: "products",
  product: "products",
  shop: "products",
  store: "products",
  collections: "products",
  pricing: "products",
  plans: "products",
  blog: "content",
  news: "content",
  articles: "content",
  stories: "content",
  journal: "content",
  docs: "docs",
  documentation: "docs",
  developers: "docs",
  reference: "docs",
  manuals: "docs",
  support: "support",
  help: "support",
  faq: "support",
  legal: "utility",
  privacy: "utility",
  terms: "utility",
  cookies: "utility",
  login: "utility",
  signin: "utility",
  signup: "utility",
  account: "utility",
  cart: "utility",
  checkout: "utility",
  search: "utility",
  sitemap: "utility",
};

const LANDING_SEGMENTS = new Set(["promo", "campaign", "lp"]);
const CONTACT_SEGMENTS = new Set(["contact"]);
const ACCOUNT_SEGMENTS = new Set(["login", "signin", "signup", "account"]);

/**
 * @param {string} url Normalized page URL.
 * @param {{ isRoot: boolean, hasChildren: boolean }} context
 *   hasChildren: other crawled URLs live below this path (it is a section hub).
 * @returns {{ districtId: string, pageType: import("@/types/website.js").PageType, confident: boolean }}
 */
export function classifyPage(url, { isRoot, hasChildren }) {
  if (isRoot) return { districtId: "main", pageType: "homepage", confident: true };

  const segments = pathSegments(url).map((s) => s.toLowerCase());
  const first = segments[0] ?? "";
  const last = segments.at(-1) ?? "";
  const districtId = SEGMENT_DISTRICTS[first];

  if (!districtId) {
    return { districtId: "other", pageType: hasChildren ? "category" : "unknown", confident: false };
  }

  if (CONTACT_SEGMENTS.has(last)) return { districtId, pageType: "contact", confident: true };

  /** @type {import("@/types/website.js").PageType} */
  let pageType;
  switch (districtId) {
    case "main":
      pageType = LANDING_SEGMENTS.has(first) ? "landing" : hasChildren ? "category" : "landing";
      break;
    case "products":
      pageType = hasChildren || segments.length === 1 ? "category" : "product";
      break;
    case "content":
      pageType = hasChildren || segments.length === 1 ? "category" : "article";
      break;
    case "docs":
      pageType = hasChildren || segments.length === 1 ? "category" : "documentation";
      break;
    case "support":
      pageType = hasChildren || segments.length === 1 ? "category" : "support";
      break;
    case "utility":
      pageType = ACCOUNT_SEGMENTS.has(first) ? "account" : "utility";
      break;
    default:
      pageType = "unknown";
  }
  return { districtId, pageType, confident: true };
}

export function districtColor(colorKey) {
  return districtColors[colorKey] ?? districtColors.other;
}
