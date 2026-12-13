/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { HtmlLang } from "@/features/landing/html-lang";
import { Landing } from "@/features/landing/landing-sections";
import { StructuredData } from "@/features/seo/structured-data";
import { getDictionary } from "@/i18n/dictionaries";

const t = getDictionary("tr");

/** Turkish share image, rendered by scripts/build-og-images.mjs. */
const shareImage = {
  url: "/og/tr.jpg",
  width: 1200,
  height: 630,
  alt: "SiteWorld: bir web sitesi, ilçeleri, kuleleri ve yollarıyla 3D gece şehri olarak. Her web sitesinin bir dünyası var.",
};

/** @type {import("next").Metadata} */
export const metadata = {
  title: { absolute: t.meta.title },
  description: t.meta.description,
  alternates: { canonical: "/tr", languages: { en: "/", tr: "/tr", "x-default": "/" } },
  openGraph: {
    title: t.meta.title,
    description: t.meta.description,
    locale: "tr_TR",
    images: [shareImage],
  },
  twitter: { images: [shareImage] },
};

/** Turkish home page — the same landing, Turkish copy. */
export default function TurkishHomePage() {
  return (
    <>
      <HtmlLang lang="tr" />
      <StructuredData locale="tr" />
      <Landing locale="tr" />
    </>
  );
}
