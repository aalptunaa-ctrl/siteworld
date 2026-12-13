/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import Link from "next/link";

import { homePath, localeNames, locales } from "@/i18n/config";
import { setLocale } from "@/i18n/locale-store";
import { cn } from "@/lib/utils";

/**
 * EN / TR switch. On the landing page it links to the other language's URL;
 * on product screens (scan, city) it switches the interface in place.
 */
export function LanguageSwitcher({ locale, label, className, navigate = true }) {
  const item = (l) =>
    cn(
      "rounded-xs px-2 py-1 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors",
      l === locale ? "bg-night-700 text-ink-50" : "text-ink-400 hover:text-ink-50",
    );
  return (
    <nav aria-label={label} className={cn("flex rounded-sm border border-line-strong p-0.5", className)}>
      {locales.map((l) =>
        navigate ? (
          <Link
            key={l}
            href={homePath(l)}
            hrefLang={l}
            lang={l}
            aria-current={l === locale ? "true" : undefined}
            title={localeNames[l]}
            className={item(l)}
          >
            {l}
          </Link>
        ) : (
          <button
            key={l}
            type="button"
            lang={l}
            aria-pressed={l === locale}
            title={localeNames[l]}
            onClick={() => setLocale(l)}
            className={item(l)}
          >
            {l}
          </button>
        ),
      )}
    </nav>
  );
}
