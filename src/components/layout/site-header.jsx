/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { routes } from "@/config/routes";
import { getMainNav } from "@/config/site";
import { cn } from "@/lib/utils";

import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";
import { useChrome } from "./use-chrome";

/** True once the page has scrolled past the top. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return scrolled;
}

/** The in-page section (by anchor id) currently in the middle of the viewport. */
function useActiveSection(ids, enabled) {
  const [active, setActive] = useState(null);
  const key = ids.join("|");
  useEffect(() => {
    if (!enabled) return;
    const els = key
      .split("|")
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!els.length) return;
    const seen = new Map();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        setActive(els.find((el) => seen.get(el.id))?.id ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [key, enabled]);
  return active;
}

/**
 * Site header for content pages, in the page's language. The world view uses
 * its own full-screen HUD instead. Navigation only lists features that are
 * live in this build.
 */
export function SiteHeader() {
  const { locale, t, link, landing, home } = useChrome();
  const items = getMainNav().map(link);
  const scrolled = useScrolled();
  const anchors = items.map((i) => i.href.split("#")[1]).filter(Boolean);
  const active = useActiveSection(anchors, landing);
  const clear = landing && !scrolled;

  return (
    <header
      lang={locale}
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-500",
        clear ? "border-transparent bg-night-950/0" : "glass border-line",
      )}
    >
      <Container className="relative flex h-(--sw-header-height) items-center justify-between gap-4">
        <Logo href={home} />
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {items.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={active && item.href.endsWith(`#${active}`) ? "true" : undefined}
                  className="relative rounded-full px-3 py-1.5 text-sm text-ink-200 transition-colors duration-300 hover:text-ink-50 aria-[current]:text-ink-50"
                >
                  {active && item.href.endsWith(`#${active}`) ? (
                    <motion.span
                      layoutId="nav-active"
                      transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-night-700/70"
                    />
                  ) : null}
                  <span className="relative">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-1.5">
          <LanguageSwitcher
            locale={locale}
            label={t.language}
            navigate={landing}
            className="hidden sm:flex"
          />
          <ThemeToggle labels={t.theme} />
          <Button asChild size="sm" className="hidden rounded-full px-4 md:inline-flex">
            <Link href={routes.explore}>{t.cta}</Link>
          </Button>
          <MobileNav items={items} labels={t} locale={locale} navigate={landing} />
        </div>
      </Container>
    </header>
  );
}
