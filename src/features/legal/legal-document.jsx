/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import Link from "next/link";

import { Container } from "@/components/ui/container";
import { routes } from "@/config/routes";
import { usePublicConfig } from "@/features/scan/use-public-config";
import { useLocale } from "@/i18n/locale-store";

import { legalChrome, legalDocs } from "./legal-content.js";

const fill = (text, values) =>
  text.replace(/\{(\w+)\}/g, (_, k) =>
    values[k] === null || values[k] === undefined ? "" : String(values[k]),
  );
const resolvable = (text, values) =>
  [...text.matchAll(/\{(\w+)\}/g)].every(([, k]) => values[k] !== null && values[k] !== undefined);

const others = { terms: ["privacy", "bot"], privacy: ["terms", "bot"], bot: ["terms", "privacy"] };

/** Terms / privacy / bot page, in the product language, with this server's real limits. */
export function LegalDocument({ kind }) {
  const locale = useLocale();
  const config = usePublicConfig().data;
  const doc = legalDocs[kind][locale];
  const analytics = Boolean(config?.analyticsToken);
  // Sections marked `analytics` appear only while visit statistics are on.
  const sections = doc.sections.filter((s) => !s.analytics || analytics);
  const lead = analytics && doc.leadAnalytics ? doc.leadAnalytics : doc.lead;
  const ui = legalChrome[locale];
  const values = {
    pages: config ? (config.maxPages ?? 200) : null,
    scans: config?.scansPerDay ?? null,
    days: config?.retentionDays ?? null,
  };

  return (
    <div className="flex-1">
      <Container width="narrow" className="py-16 sm:py-24">
        <p className="font-mono text-xs tracking-wide text-amber-400">SITEWORLD</p>
        <h1 className="display-tight mt-3 text-4xl sm:text-5xl">{doc.title}</h1>
        <p className="mt-5 text-lg text-ink-200">{lead}</p>

        <div className="mt-12 flex flex-col divide-y divide-line border-y border-line">
          {sections.map((section) => (
            <section key={section.h} className="grid gap-3 py-8 sm:grid-cols-[12rem_1fr] sm:gap-8">
              <h2 className="text-base font-semibold text-ink-50">{section.h}</h2>
              <div className="flex flex-col gap-3 text-ink-200">
                {section.p
                  .filter((p) => resolvable(p, values))
                  .map((p) => (
                    <p key={p}>{fill(p, values)}</p>
                  ))}
                {section.code ? (
                  <pre className="overflow-x-auto rounded-md border border-line bg-night-900 px-4 py-3 font-mono text-sm text-ink-50">
                    {section.code}
                  </pre>
                ) : null}
              </div>
            </section>
          ))}
          <section className="grid gap-3 py-8 sm:grid-cols-[12rem_1fr] sm:gap-8">
            <h2 className="text-base font-semibold text-ink-50">{ui.contact}</h2>
            <div className="flex flex-col gap-2 text-ink-200">
              {config?.contactEmail ? (
                <p>
                  {ui.contactEmail.split("{email}")[0]}
                  <a
                    href={`mailto:${config.contactEmail}`}
                    className="text-electric-300 underline underline-offset-2"
                  >
                    {config.contactEmail}
                  </a>
                  {ui.contactEmail.split("{email}")[1]}
                </p>
              ) : null}
              {config?.repoUrl ? (
                <p>
                  <a href={config.repoUrl} className="text-electric-300 underline underline-offset-2">
                    {ui.contactRepo}
                  </a>
                </p>
              ) : null}
              {config && !config.contactEmail && !config.repoUrl ? <p>{ui.contactNone}</p> : null}
            </div>
          </section>
        </div>

        <p className="mt-6 text-xs text-ink-500">{ui.note}</p>
        <nav className="mt-8 flex gap-6 text-sm">
          {others[kind].map((k) => (
            <Link key={k} href={routes[k]} className="text-ink-300 hover:text-amber-400">
              {legalDocs[k][locale].title}
            </Link>
          ))}
        </nav>
      </Container>
    </div>
  );
}
