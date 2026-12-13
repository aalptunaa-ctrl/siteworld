/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { isFeatureEnabled } from "./features.js";
import { routes } from "./routes.js";

export const siteConfig = Object.freeze({
  name: "SiteWorld",
  tagline: "Every website has a world.",
  description:
    "SiteWorld turns a website's pages, links and health into an explorable 3D city — every page a building, every link a road.",
  /** Fallback for absolute URLs in metadata. Override with NEXT_PUBLIC_SITE_URL. */
  defaultUrl: "http://localhost:3000",
  locale: "en_US",
  /** Creator and copyright holder. */
  author: Object.freeze({
    name: "Alp Tuna",
    email: "contact@alpt.me",
    linkedin: "https://www.linkedin.com/in/alp-tuna-124b5350",
  }),
});

/**
 * @typedef {object} NavItem
 * @property {string} key Translation key in `i18n/dictionaries.js` (chrome.nav).
 * @property {string} [anchor] Section id on the (localized) home page.
 * @property {string} [href] Absolute route for product pages (English only).
 * @property {import("./features.js").FeatureKey} feature Rendered only while this feature is enabled.
 */

/** @type {readonly NavItem[]} */
const allMainNav = [
  { key: "howItWorks", anchor: "how-it-works", feature: "landingSections" },
  { key: "analysis", anchor: "analysis", feature: "landingSections" },
  { key: "city", anchor: "city", feature: "landingSections" },
  { key: "faq", anchor: "faq", feature: "landingSections" },
  { key: "exploreDemo", href: routes.explore, feature: "demoWorld" },
  { key: "scan", href: routes.scan, feature: "scanning" },
];

/** @type {readonly NavItem[]} */
const allFooterNav = [
  { key: "howItWorks", anchor: "how-it-works", feature: "landingSections" },
  { key: "analysis", anchor: "analysis", feature: "landingSections" },
  { key: "faq", anchor: "faq", feature: "landingSections" },
  { key: "exploreDemo", href: routes.explore, feature: "demoWorld" },
  { key: "scan", href: routes.scan, feature: "scanning" },
];

/** Navigation entries whose destination exists in the current build. */
export function getMainNav() {
  return allMainNav.filter((item) => isFeatureEnabled(item.feature));
}

export function getFooterNav() {
  return allFooterNav.filter((item) => isFeatureEnabled(item.feature));
}
