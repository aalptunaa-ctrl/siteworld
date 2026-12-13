/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";

import { routes } from "@/config/routes";
import { useT } from "@/i18n/ui";

import { usePublicConfig } from "./use-public-config.js";

/** What a scan does and doesn't do — with this deployment's demo limits when demo mode is on. */
export function ScanFacts() {
  const t = useT();
  const config = usePublicConfig().data;
  const demo = config?.demo;
  const facts = [
    t("Only public pages are fetched. Private networks, local addresses and logins are refused."),
    t("robots.txt is respected, including crawl-delay; sitemaps are read for pages links don't reach."),
    demo
      ? t("On this public demo a scan stops at {n} pages or 5 minutes, whichever comes first.", {
          n: config.maxPages,
        })
      : t("A scan stops at 200 pages, depth 6 or 10 minutes, whichever comes first."),
    t("Pages that need JavaScript are rendered in a headless browser when one is available."),
  ];
  if (demo) {
    facts.push(t("Each visitor can start {n} scans a day.", { n: config.scansPerDay }));
    if (config.retentionDays)
      facts.push(
        t(
          "Results are deleted after {n} days. Scans aren't listed publicly, but anyone with a scan's link can open it.",
          { n: config.retentionDays },
        ),
      );
  }
  return (
    <>
      <ul className="mt-6 flex flex-col gap-2">
        {facts.map((f) => (
          <li key={f} className="flex gap-2 text-sm text-ink-400">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
            {f}
          </li>
        ))}
      </ul>
      {demo ? (
        <p className="mt-4 text-xs text-ink-500">
          {t("By starting a scan you agree to the")}{" "}
          <Link href={routes.terms} className="text-ink-300 underline underline-offset-2 hover:text-ink-50">
            {t("terms of use")}
          </Link>
          {" · "}
          <Link href={routes.privacy} className="text-ink-300 underline underline-offset-2 hover:text-ink-50">
            {t("Privacy")}
          </Link>
        </p>
      ) : null}
    </>
  );
}
