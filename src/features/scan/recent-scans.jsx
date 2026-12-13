/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { routes } from "@/config/routes";
import { scanApi } from "@/services/scan-api";

import { useT } from "@/i18n/ui";

import { getMyScans } from "./my-scans.js";
import { formatDateTime, statusLabel, statusTone } from "./scan-labels.js";
import { usePublicConfig } from "./use-public-config.js";

/**
 * Recent scans. On the public demo nothing is listed for everyone: the
 * visitor sees the scans this browser started.
 */
export function RecentScans() {
  const t = useT();
  const config = usePublicConfig();
  const demo = config.data?.demo ?? false;
  const [mine, setMine] = useState(null);
  useEffect(() => {
    // localStorage only exists in the browser; read it after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(getMyScans());
  }, []);
  const ids = demo ? mine : undefined;
  const query = useQuery({
    queryKey: ["scans", ids ?? "all"],
    queryFn: ({ signal }) => scanApi.list(signal, ids),
    enabled: config.isSuccess && (!demo || (mine !== null && mine.length > 0)),
    refetchInterval: 5000,
  });
  if (query.isPending) return null;
  if (query.isError)
    return (
      <p className="mt-12 text-sm text-ink-400">
        {t("Recent scans couldn't be loaded:")} {query.error.message}
      </p>
    );
  if (query.data.length === 0) return null;
  return (
    <section className="mt-14" aria-labelledby="recent-scans">
      <h2 id="recent-scans" className="mb-3 text-lg">
        {demo ? t("Your scans in this browser") : t("Recent scans")}
      </h2>
      <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-night-850/70">
        {query.data.map((scan) => (
          <li key={scan.id}>
            <Link
              href={routes.scanProgress(scan.id)}
              className="flex items-center gap-3 px-4 py-3 hover:bg-night-800"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-ink-50">{scan.host}</span>
                <span className="block text-xs text-ink-400">
                  {formatDateTime(scan.createdAt, t.locale)} ·{" "}
                  {t("{n} pages", { n: scan.progress.processedPages })}
                </span>
              </span>
              <Badge tone={statusTone[scan.status]}>{t(statusLabel[scan.status])}</Badge>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
