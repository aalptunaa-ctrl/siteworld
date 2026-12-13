/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { Container } from "@/components/ui/container";
import { FeaturedScans } from "@/features/scan/featured-scans";
import { RecentScans } from "@/features/scan/recent-scans";
import { ScanFacts } from "@/features/scan/scan-facts";
import { UrlForm } from "@/features/scan/url-form";
import { T } from "@/i18n/t";

export const metadata = {
  title: "Scan a website",
  description:
    "Scan a public website for free: SiteWorld crawls its pages, checks links, metadata, accessibility and performance, and turns the result into a 3D city you can explore.",
  alternates: { canonical: "/scan" },
};

export default function ScanPage() {
  return (
    // At least a screen tall: the example cities and recent scans load after
    // the page, and must not push the footer up into view as they appear.
    <div className="bg-blueprint min-h-dvh flex-1">
      <Container width="narrow" className="py-16 sm:py-24">
        <h1 className="text-3xl sm:text-4xl">
          <T>Scan a website</T>
        </h1>
        <p className="mt-3 text-ink-200">
          <T>
            Enter a public address. SiteWorld crawls its pages and links, analyses them and builds a city you
            can walk through.
          </T>
        </p>
        <UrlForm className="mt-8" autoFocus />
        <ScanFacts />
        <FeaturedScans />
        <RecentScans />
      </Container>
    </div>
  );
}
