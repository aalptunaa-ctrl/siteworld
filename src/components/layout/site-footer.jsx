/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import Link from "next/link";

import { Container } from "@/components/ui/container";
import { routes } from "@/config/routes";
import { getFooterNav, siteConfig } from "@/config/site";
import { usePublicConfig } from "@/features/scan/use-public-config";

import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { useChrome } from "./use-chrome";

export function SiteFooter() {
  const { locale, t, link, landing, home } = useChrome();
  const items = getFooterNav().map(link);
  const repoUrl = usePublicConfig().data?.repoUrl;
  const about = [
    { key: "story", label: t.footer.story, href: routes.story },
    { key: "terms", label: t.footer.terms, href: routes.terms },
    { key: "privacy", label: t.footer.privacy, href: routes.privacy },
    { key: "bot", label: t.footer.bot, href: routes.bot },
    ...(repoUrl ? [{ key: "source", label: t.footer.source, href: repoUrl, external: true }] : []),
  ];

  return (
    <footer lang={locale} className="border-t border-line bg-night-950">
      <Container className="flex flex-col gap-8 py-12 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-sm flex-col gap-3">
          <Logo href={home} />
          <p className="text-sm text-ink-400">{t.footer.description}</p>
          <LanguageSwitcher locale={locale} label={t.language} navigate={landing} className="mt-1 w-fit" />
        </div>
        <div className="flex gap-16">
          {items.length > 0 ? <FooterColumn title={t.footer.product} items={items} label="Footer" /> : null}
          <FooterColumn title={t.footer.about} items={about} label={t.footer.about} />
        </div>
      </Container>
      <Container className="flex flex-col gap-2 border-t border-line py-6 text-xs leading-relaxed text-ink-400 sm:flex-row sm:justify-between sm:gap-8">
        <p>{t.footer.note}</p>
        <p className="shrink-0">
          © 2026 SiteWorld · {t.footer.madeBy}{" "}
          <a
            href={`mailto:${siteConfig.author.email}`}
            className="text-ink-200 underline decoration-ink-400/60 underline-offset-2 transition-colors hover:text-amber-400"
          >
            {siteConfig.author.name}
          </a>
        </p>
      </Container>
    </footer>
  );
}

function FooterColumn({ title, items, label }) {
  return (
    <nav aria-label={label}>
      <h2 className="mb-4 font-mono text-xs font-normal tracking-[0.2em] text-amber-400 uppercase">
        {title}
      </h2>
      <ul className="flex flex-col gap-2 text-sm">
        {items.map((item) => {
          const className = "group inline-flex items-center text-ink-200 transition-colors hover:text-ink-50";
          const content = (
            <>
              <span
                aria-hidden="true"
                className="h-px w-0 bg-amber-400 transition-[width,margin] duration-300 ease-out group-hover:mr-2 group-hover:w-3"
              />
              {item.label}
            </>
          );
          return (
            <li key={item.key}>
              {item.external ? (
                <a href={item.href} className={className} rel="noopener noreferrer">
                  {content}
                </a>
              ) : (
                <Link href={item.href} className={className}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
