/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Container } from "@/components/ui/container";
import { routes } from "@/config/routes";
import { defaultDemoWorldId } from "@/features/demo";
import { FeaturedScans } from "@/features/scan/featured-scans";
import { UrlForm } from "@/features/scan/url-form";
import { getDictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";

import { FaqList } from "./faq-list";
import { HeroWorld } from "./hero-world";
import { LegendGlyph } from "./legend-glyphs";
import { CountUp, PointerParallax, Reveal, ScrollLine, Spotlight, Underline } from "./reveal";
import { Showcase } from "./showcase";

/**
 * The marketing page, in one locale. All copy comes from
 * `i18n/dictionaries.js`; colours come from theme tokens, so the page works
 * in both the light and the dark theme.
 *
 * Visual language: a night city seen as a map — hairlines, numbered
 * sections, the city's own legend glyphs, sodium-amber highlights over the
 * electric/cyan data colours.
 */
export function Landing({ locale }) {
  const t = getDictionary(locale);
  return (
    <div lang={locale} className="contents">
      <Hero t={t} />
      <ShowcaseSection t={t.showcase} />
      <HowItWorks t={t.how} />
      <CityGlossary t={t.city} />
      <Analysis t={t.analysis} />
      <Principles t={t.principles} />
      <Faq t={t.faq} />
      <FinalCta t={t} />
    </div>
  );
}

// ── Hero ─────────────────────────────────────────────────────────────────────

function Hero({ t }) {
  const h = t.hero;
  return (
    <section className="relative isolate flex min-h-[calc(100dvh-var(--sw-header-height))] flex-col justify-center overflow-hidden bg-night-950">
      <div className="absolute inset-0 -z-10">
        <PointerParallax className="absolute inset-0">
          <HeroWorld worldId={defaultDemoWorldId} />
        </PointerParallax>
        {/* Keep the copy readable over the city on every screen size and theme. */}
        <div className="absolute inset-0 bg-gradient-to-r from-night-950 via-night-950/80 to-night-950/0 max-lg:via-night-950/70 max-lg:to-night-950/40" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-night-950/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-night-900 to-transparent" />
      </div>

      <Container className="py-12 sm:py-16">
        <div className="max-w-[46rem]">
          <HeroIn>
            <p className="inline-flex items-center gap-2.5 rounded-full border border-line-strong bg-night-950/40 py-1 pr-3.5 pl-2.5 text-xs text-ink-200 backdrop-blur-md">
              <span className="relative flex size-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-success/60" />
                <span className="relative size-2 rounded-full bg-success" />
              </span>
              {h.live}
            </p>
          </HeroIn>
          <HeroIn delay={0.06}>
            <h1 className="display-tight mt-6 text-[clamp(2.8rem,7.4vw,5.6rem)] leading-[0.92]">
              {h.titleA}
              <br />
              <span className="relative inline-block text-amber-400">
                {h.titleB}
                <Underline className="text-amber-400/60" />
              </span>
            </h1>
          </HeroIn>
          <HeroIn delay={0.14}>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-200">{h.lead}</p>
          </HeroIn>
          <HeroIn delay={0.22} className="mt-8 max-w-xl">
            <UrlForm labels={t.urlForm} />
          </HeroIn>
          <HeroIn delay={0.28} className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <ArrowLink href={routes.world(defaultDemoWorldId)}>{h.demo}</ArrowLink>
            <p className="max-w-xs text-xs leading-relaxed text-ink-400">{h.note}</p>
            <FeaturedScans compact className="w-full" />
          </HeroIn>
          <HeroIn delay={0.36}>
            <dl className="mt-8 flex max-w-xl flex-wrap gap-y-5 border-t border-line pt-6">
              {h.stats.map(([value, label], i) => (
                <div
                  key={label}
                  className={cn(
                    "flex min-w-[7.5rem] flex-1 flex-col-reverse gap-1 pr-5",
                    i > 0 &&
                      "border-l border-line pl-5 max-sm:[&:nth-child(3)]:border-l-0 max-sm:[&:nth-child(3)]:pl-0",
                  )}
                >
                  <dt className="text-xs leading-snug text-ink-400">{label}</dt>
                  <dd className="tabular font-display text-[1.75rem] leading-tight font-semibold whitespace-nowrap text-ink-50">
                    <CountUp value={value} />
                  </dd>
                </div>
              ))}
            </dl>
          </HeroIn>
        </div>
      </Container>

      <a
        href="#showcase"
        className="group absolute bottom-6 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-xs text-ink-400 transition-colors hover:text-ink-50 lg:[@media(min-height:860px)]:flex"
      >
        <span className="flex h-8 w-5 justify-center rounded-full border border-line-strong pt-1.5">
          <span className="h-1.5 w-0.5 animate-bounce rounded-full bg-amber-400" />
        </span>
        {h.scroll}
      </a>
    </section>
  );
}

/** Hero entrance in CSS (see .sw-hero-in in globals.css): visible from the first paint. */
function HeroIn({ delay = 0, className, children }) {
  return (
    <div className={cn("sw-hero-in", className)} style={{ "--sw-hero-delay": `${delay}s` }}>
      {children}
    </div>
  );
}

// ── Showcase ─────────────────────────────────────────────────────────────────

function ShowcaseSection({ t }) {
  return (
    <section id="showcase" className="relative scroll-mt-16 overflow-hidden bg-night-900 py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-electric-500/10 blur-[120px]"
      />
      <Container className="relative">
        <SectionHeading index="01" eyebrow={t.eyebrow} title={t.title} lead={t.lead} />
        <Reveal className="mt-12">
          <Showcase tabs={t.tabs} labels={{ pause: t.pause, play: t.play }} />
        </Reveal>
      </Container>
    </section>
  );
}

// ── How it works ─────────────────────────────────────────────────────────────

function HowItWorks({ t }) {
  return (
    <section id="how-it-works" className="scroll-mt-16 border-y border-line bg-night-950 py-20 sm:py-28">
      <Container>
        <SectionHeading index="02" eyebrow={t.eyebrow} title={t.title} align="left" />
        <div className="relative mt-16">
          <ScrollLine className="absolute top-0 right-0 left-0 hidden h-px lg:block" />
          <ScrollLine vertical className="absolute top-0 bottom-0 left-[5px] w-px lg:hidden" />
          <ol className="grid gap-12 lg:grid-cols-4 lg:gap-8">
            {t.steps.map(([title, text], i) => (
              <Reveal as="li" key={title} delay={i * 0.08} className="relative pl-8 lg:pt-10 lg:pl-0">
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 left-0 size-[11px] rounded-full border-2 border-amber-400 bg-night-950 lg:top-0 lg:-translate-y-1/2"
                />
                <p className="tabular font-mono text-xs tracking-widest text-amber-400">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-3 text-xl">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-200">{text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}

// ── City glossary (a map legend) ─────────────────────────────────────────────

function CityGlossary({ t }) {
  return (
    <section id="city" className="scroll-mt-16 bg-night-900 py-20 sm:py-28">
      <Container className="grid gap-14 lg:grid-cols-[1fr_1.7fr] lg:items-start">
        <div className="lg:sticky lg:top-28">
          <SectionHeading index="03" eyebrow={t.eyebrow} title={t.title} lead={t.lead} align="left" />
        </div>
        <ul className="grid border-t border-line sm:grid-cols-2">
          {t.items.map(([term, meaning], i) => (
            <Reveal
              key={term}
              as="li"
              delay={(i % 2) * 0.06}
              className="group flex gap-4 border-b border-line py-5 sm:odd:pr-6 sm:even:border-l sm:even:pl-6"
            >
              <span
                aria-hidden="true"
                className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-line bg-night-850 transition-[border-color,transform,background-color] duration-300 ease-out group-hover:-translate-y-0.5 group-hover:border-amber-400/50 group-hover:bg-night-800"
              >
                <LegendGlyph index={i} className="size-11" />
              </span>
              <div>
                <h3 className="font-display text-lg font-semibold text-ink-50">{term}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-400 transition-colors group-hover:text-ink-200">
                  {meaning}
                </p>
              </div>
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}

// ── Analysis (bento) ─────────────────────────────────────────────────────────

/** Per category: grid span, accent and — for the wide cards — the measures it reports. */
const analysisStyle = [
  { tone: "var(--sw-electric-400)", dot: "bg-electric-400" },
  { tone: "var(--sw-cyan-400)", dot: "bg-cyan-400" },
  { tone: "var(--sw-amber-400)", dot: "bg-amber-400", wide: true, chips: ["LCP", "FCP", "TBT", "CLS"] },
  {
    tone: "var(--sw-violet-400)",
    dot: "bg-violet-400",
    wide: true,
    chips: ["WCAG 2.2", "A", "AA", "axe-core"],
  },
  { tone: "var(--sw-success)", dot: "bg-success" },
  { tone: "var(--sw-cyan-400)", dot: "bg-cyan-400" },
  { tone: "var(--sw-electric-400)", dot: "bg-electric-400" },
  { tone: "var(--sw-amber-400)", dot: "bg-amber-400" },
];

function Analysis({ t }) {
  return (
    <section
      id="analysis"
      className="relative scroll-mt-16 overflow-hidden border-y border-line bg-night-950 py-20 sm:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-0 size-[40rem] rounded-full bg-violet-500/10 blur-[120px]"
      />
      <Container className="relative">
        <SectionHeading index="04" eyebrow={t.eyebrow} title={t.title} lead={t.lead} align="left" />
        <ul className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {t.items.map(([title, text, source], i) => {
            const s = analysisStyle[i];
            return (
              <Reveal as="li" key={title} delay={(i % 4) * 0.05} className={cn(s.wide && "sm:col-span-2")}>
                <Spotlight
                  tone={s.tone}
                  className="flex h-full flex-col rounded-xl border border-line bg-night-850/70 p-6 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-line-strong"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="tabular font-mono text-xs text-ink-500">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-ink-400 uppercase">
                      <span className={cn("size-1.5 rounded-full", s.dot)} />
                      {source}
                    </span>
                  </div>
                  <h3 className={cn("mt-6", s.wide ? "text-2xl" : "text-xl")}>{title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-200">{text}</p>
                  {s.chips ? (
                    <ul className="mt-6 flex flex-wrap gap-1.5" aria-hidden="true">
                      {s.chips.map((c) => (
                        <li
                          key={c}
                          className="rounded-md border border-line-strong bg-night-900/60 px-2.5 py-1 font-mono text-xs text-ink-200"
                        >
                          {c}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </Spotlight>
              </Reveal>
            );
          })}
          <Reveal as="li" className="sm:col-span-2">
            <div className="flex h-full items-center rounded-xl border border-dashed border-line-strong p-6">
              <p className="text-sm leading-relaxed text-ink-200">{t.tech}</p>
            </div>
          </Reveal>
        </ul>
      </Container>
    </section>
  );
}

// ── Principles (a short manifesto) ───────────────────────────────────────────

function Principles({ t }) {
  return (
    <section className="bg-night-900 py-20 sm:py-28">
      <Container>
        <SectionHeading index="05" eyebrow={t.eyebrow} title={t.title} align="left" />
        <ol className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {t.items.map(([title, text], i) => (
            <Reveal
              as="li"
              key={title}
              delay={(i % 3) * 0.06}
              className="group relative border-t border-line pt-6"
            >
              <div
                aria-hidden="true"
                className="absolute -top-px left-0 h-px w-0 bg-amber-400 transition-[width] duration-500 ease-out group-hover:w-24"
              />
              <p className="tabular font-mono text-xs text-amber-400">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-3 text-xl">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-200">{text}</p>
            </Reveal>
          ))}
        </ol>
      </Container>
    </section>
  );
}

// ── FAQ ──────────────────────────────────────────────────────────────────────

function Faq({ t }) {
  return (
    <section id="faq" className="scroll-mt-16 border-t border-line bg-night-950 py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.8fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading index="06" eyebrow={t.eyebrow} title={t.title} align="left" />
        </div>
        <Reveal>
          <FaqList items={t.items} />
        </Reveal>
      </Container>
    </section>
  );
}

// ── Final call to action ─────────────────────────────────────────────────────

function FinalCta({ t }) {
  const f = t.final;
  return (
    <section className="relative isolate overflow-hidden bg-night-950 pt-24 pb-52 sm:pt-32 sm:pb-64">
      {/* Night sky with a sodium-lit horizon and the skyline under it. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(70%_55%_at_50%_100%,rgb(255_182_72/0.22),transparent_70%)]"
      />
      <Skyline />
      <Container className="relative text-center">
        <Reveal>
          <h2 className="display-tight mx-auto max-w-4xl text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.95]">
            {f.title} <span className="text-amber-400">{f.titleB}</span>
          </h2>
        </Reveal>
        <Reveal delay={0.08}>
          <p className="mx-auto mt-6 max-w-lg text-lg text-ink-200">{f.lead}</p>
        </Reveal>
        <Reveal delay={0.16} className="mx-auto mt-10 max-w-xl text-left">
          <UrlForm labels={t.urlForm} />
        </Reveal>
        <Reveal delay={0.22} className="flex justify-center">
          <ArrowLink href={routes.world(defaultDemoWorldId)}>{f.demo}</ArrowLink>
        </Reveal>
      </Container>
    </section>
  );
}

/**
 * Decorative skyline with lit windows — deterministic (a fixed pseudo-random
 * sequence), so server and client render the same; carries no data.
 */
const SKYLINE = (() => {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const towers = [];
  for (let x = 0; x < 1440;) {
    const w = 22 + Math.round(rnd() * 26);
    const h = 40 + Math.round(rnd() ** 1.6 * 150);
    const windows = [];
    for (let wy = 10; wy < h - 6; wy += 9)
      for (let wx = 5; wx < w - 6; wx += 7) if (rnd() < 0.13) windows.push([x + wx, 200 - h + wy]);
    towers.push({ x, w, h, windows });
    x += w + 2 + Math.round(rnd() * 4);
  }
  return towers;
})();

function Skyline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 200"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 -z-10 h-40 w-full sm:h-52"
    >
      <defs>
        <linearGradient id="final-tower" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--sw-night-700)" />
          <stop offset="1" stopColor="var(--sw-night-950)" />
        </linearGradient>
      </defs>
      {SKYLINE.map((t) => (
        <g key={t.x}>
          <rect x={t.x} y={200 - t.h} width={t.w} height={t.h} fill="url(#final-tower)" />
          {t.windows.map(([wx, wy]) => (
            <rect key={`${wx}-${wy}`} x={wx} y={wy} width="3" height="4" className="fill-amber-400/80" />
          ))}
        </g>
      ))}
      <path d="M0 199.5H1440" stroke="var(--sw-amber-400)" strokeOpacity="0.6" />
    </svg>
  );
}

// ── Building blocks ──────────────────────────────────────────────────────────

function ArrowLink({ href, children }) {
  return (
    <Link
      href={href}
      className="group inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-night-850/60 px-5 text-sm font-medium text-ink-50 backdrop-blur transition-[border-color,background-color] duration-300 hover:border-amber-400/60 hover:bg-night-800"
    >
      {children}
      <ArrowRight
        aria-hidden="true"
        className="size-4 text-amber-400 transition-transform duration-300 ease-out group-hover:translate-x-1"
      />
    </Link>
  );
}

function SectionHeading({ index, eyebrow, title, lead, align = "center" }) {
  const center = align === "center";
  return (
    <Reveal className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p
        className={cn(
          "flex items-center gap-3 font-mono text-xs tracking-[0.2em] text-amber-400 uppercase",
          center && "justify-center",
        )}
      >
        <span className="tabular text-ink-500">{index}</span>
        <span aria-hidden="true" className="h-px w-8 bg-amber-400/50" />
        {eyebrow}
      </p>
      <h2 className="display-tight mt-5 text-[clamp(2.1rem,4.6vw,3.6rem)] leading-[1]">{title}</h2>
      {lead ? <p className="mt-5 text-lg leading-relaxed text-ink-200">{lead}</p> : null}
    </Reveal>
  );
}
