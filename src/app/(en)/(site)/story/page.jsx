/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { StoryPage } from "@/features/story/story-page";

export const metadata = {
  title: "How SiteWorld was built",
  description:
    "Why a website should be a city, how one front-end developer built SiteWorld in a month with an AI assistant, and how the crawl, the analysis and the 3D city work.",
  alternates: { canonical: "/story" },
};

export default function Page() {
  return <StoryPage />;
}
