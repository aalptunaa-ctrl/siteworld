/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { routes } from "@/config/routes";
import { cn } from "@/lib/utils";
import { scanApi } from "@/services/scan-api";

import { useT } from "@/i18n/ui";

import { usePublicConfig } from "./use-public-config.js";

/**
 * The example cities the deployment features (SITEWORLD_FEATURED_SCANS):
 * real scans everyone can open, kept when other demo results expire.
 */
export function FeaturedScans({ className, compact = false }) {
  const t = useT();
  const ids = usePublicConfig().data?.featuredScans ?? [];
  const query = useQuery({
    queryKey: ["scans", "featured", ids],
    queryFn: ({ signal }) => scanApi.list(signal, ids),
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
  });
  const scans = (query.data ?? []).filter((s) => s.status === "completed");
  if (scans.length === 0) return null;
  // Keep the order the deployment listed them in.
  scans.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

  if (compact)
    return (
      <p className={cn("text-ink-300 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm", className)}>
        <span>{t("Example cities")}:</span>
        {scans.map((scan) => (
          <Link
            key={scan.id}
            href={routes.world(scan.id)}
            className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-night-950/40 px-3 py-1 font-mono text-xs text-ink-50 backdrop-blur-md transition-colors hover:border-amber-400 hover:text-amber-400"
          >
            {scan.host}
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        ))}
        <span className="text-xs text-ink-400">{t("Not affiliated with SiteWorld.")}</span>
      </p>
    );

  return (
    <section className={cn("mt-14", className)} aria-labelledby="featured-scans">
      <h2 id="featured-scans" className="text-lg">
        {t("Example cities")}
      </h2>
      <p className="mt-1 mb-3 text-sm text-ink-400">
        {t("Real sites, scanned by SiteWorld. Every billboard shows the page's real look.")}{" "}
        {t("These sites are not affiliated with SiteWorld and do not endorse it.")}
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {scans.map((scan) => (
          <li key={scan.id}>
            <Link
              href={routes.world(scan.id)}
              className="group flex items-center gap-3 rounded-md border border-line bg-night-850/70 px-4 py-3 transition-colors hover:border-amber-400/60 hover:bg-night-800"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-sm text-ink-50">{scan.host}</span>
                <span className="block text-xs text-ink-400">
                  {t("{n} pages", { n: scan.progress.processedPages })}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-amber-400">
                {t("Open the city")}
                <ArrowUpRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
