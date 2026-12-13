/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { siteConfig } from "@/config/site";
import { homePath } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { publicEnv } from "@/lib/env";

/**
 * schema.org description of the site and the app for search engines
 * (JSON-LD), in the page's language. Rendered on the home pages only.
 */
export function buildStructuredData(locale) {
  const t = getDictionary(locale);
  const base = publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const url = `${base}${homePath(locale) === "/" ? "/" : homePath(locale)}`;
  const author = {
    "@type": "Person",
    name: siteConfig.author.name,
    jobTitle: "Senior Front-End Developer",
    url: `${base}/story`,
    sameAs: [siteConfig.author.linkedin],
  };
  const language = locale === "tr" ? "tr-TR" : "en-US";

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        name: siteConfig.name,
        url: `${base}/`,
        inLanguage: ["en-US", "tr-TR"],
        publisher: author,
      },
      {
        "@type": "WebApplication",
        "@id": `${url}#app`,
        name: siteConfig.name,
        url,
        description: t.meta.description,
        inLanguage: language,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Any (web browser)",
        browserRequirements: "Requires a browser with WebGL",
        // The root share image has a stable path; nested ones get a hashed name.
        image: `${base}/opengraph-image.jpg`,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        author,
        isPartOf: { "@id": `${base}/#website` },
      },
    ],
  };
}

/** Escapes `<` so the JSON can never close the script element early. */
const serialize = (data) => JSON.stringify(data).replace(/</g, "\\u003c");

export function StructuredData({ locale }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialize(buildStructuredData(locale)) }}
    />
  );
}
