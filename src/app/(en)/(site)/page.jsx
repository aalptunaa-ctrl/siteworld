/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { HtmlLang } from "@/features/landing/html-lang";
import { Landing } from "@/features/landing/landing-sections";
import { StructuredData } from "@/features/seo/structured-data";
import { getDictionary } from "@/i18n/dictionaries";

const t = getDictionary("en");

/**
 * The root share image (src/app/opengraph-image.jpg). Named here because a
 * page-level `openGraph` object replaces the inherited one, images included.
 */
const shareImage = {
  url: "/opengraph-image.jpg",
  width: 1200,
  height: 630,
  alt: "SiteWorld: a website shown as a 3D night city with districts, towers and roads. Every website has a world.",
};

/** @type {import("next").Metadata} */
export const metadata = {
  title: { absolute: t.meta.title },
  description: t.meta.description,
  alternates: { canonical: "/", languages: { en: "/", tr: "/tr", "x-default": "/" } },
  openGraph: {
    title: t.meta.title,
    description: t.meta.description,
    locale: "en_US",
    images: [shareImage],
  },
  twitter: { images: [shareImage] },
};

export default function HomePage() {
  return (
    <>
      <HtmlLang lang="en" />
      <StructuredData locale="en" />
      <Landing locale="en" />
    </>
  );
}
