/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

import { LogoMark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { routes } from "@/config/routes";
import { siteConfig } from "@/config/site";
import { defaultDemoWorldId } from "@/features/demo";
import { useLocale } from "@/i18n/locale-store";

import { storyContent } from "./story-content.js";

const linkClass = "text-electric-300 underline underline-offset-2 hover:text-amber-400";

/** Replaces {email} and {linkedin} in a sentence with links. */
function withLinks(text) {
  const links = {
    email: (
      <a href={`mailto:${siteConfig.author.email}`} className={linkClass}>
        {siteConfig.author.email}
      </a>
    ),
    linkedin: (
      <a href={siteConfig.author.linkedin} className={linkClass} rel="me noopener" target="_blank">
        LinkedIn
      </a>
    ),
  };
  return text.split(/(\{\w+\})/).map((part, i) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{key && links[key] ? links[key] : part}</Fragment>;
  });
}

/** "How SiteWorld was built", in the product language. */
export function StoryPage() {
  const locale = useLocale();
  const t = storyContent[locale] ?? storyContent.en;

  return (
    <div className="bg-blueprint flex-1">
      <Container width="narrow" className="py-16 sm:py-24">
        <p className="font-mono text-xs tracking-wide text-amber-400 uppercase">{t.eyebrow}</p>
        <h1 className="display-tight mt-3 text-4xl sm:text-5xl">{t.title}</h1>
        <p className="mt-5 text-lg leading-relaxed text-ink-200">{t.lead}</p>

        <div className="mt-12 flex flex-col divide-y divide-line border-y border-line">
          {t.sections.map((section) => (
            <section key={section.h} className="grid gap-3 py-8 sm:grid-cols-[12rem_1fr] sm:gap-8">
              <h2 className="text-base font-semibold text-ink-50">{section.h}</h2>
              <div className="flex flex-col gap-3 leading-relaxed text-ink-200">
                {section.p.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <h2 className="display-tight mt-16 text-3xl">{t.howTitle}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2">
          {t.how.map((step, i) => (
            <li key={step.h} className="rounded-md border border-line bg-night-850/70 p-5">
              <p className="font-mono text-xs text-amber-400">0{i + 1}</p>
              <h3 className="mt-2 text-lg font-semibold text-ink-50">{step.h}</h3>
              <p className="text-ink-300 mt-2 text-sm leading-relaxed">{step.p}</p>
            </li>
          ))}
        </ol>

        <h2 className="mt-14 text-base font-semibold text-ink-50">{t.stackTitle}</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {t.stack.map((item) => (
            <li
              key={item}
              className="rounded-full border border-line-strong bg-night-900/60 px-3 py-1 font-mono text-xs text-ink-200"
            >
              {item}
            </li>
          ))}
        </ul>

        <div className="mt-14 flex flex-wrap items-center gap-3">
          <Button asChild size="lg">
            <Link href={routes.scan}>
              {t.cta}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href={routes.world(defaultDemoWorldId)}>{t.demo}</Link>
          </Button>
        </div>

        <section className="mt-16 flex gap-4 border-t border-line pt-8">
          <LogoMark className="size-10 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-ink-50">{t.contactTitle}</h2>
            <p className="mt-1 leading-relaxed text-ink-200">{withLinks(t.contact)}</p>
          </div>
        </section>
      </Container>
    </div>
  );
}
