/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

// Self-hosted fonts (Fontsource): no network dependency at build time, and the
// latin-ext subsets cover Turkish and other Latin-script languages.
import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@/app/globals.css";

import { CloudflareAnalytics } from "@/components/cloudflare-analytics";
import { AppProviders } from "@/components/providers/app-providers";
import { siteConfig } from "@/config/site";
import { palette } from "@/config/theme";
import { publicEnv } from "@/lib/env";
import { THEME_INIT_SCRIPT } from "@/lib/theme/theme-script";

/**
 * The document shell shared by the root layouts. There is one root layout per
 * language — app/(en)/layout.jsx and app/(tr)/layout.jsx — so the server sends
 * the right `<html lang>` from the first byte.
 */

/** @type {import("next").Metadata} */
export const rootMetadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  authors: [{ name: siteConfig.author.name }],
  creator: siteConfig.author.name,
  publisher: siteConfig.author.name,
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    locale: siteConfig.locale,
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
  },
};

/** @type {import("next").Viewport} */
export const rootViewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f9fd" },
    { media: "(prefers-color-scheme: dark)", color: palette.night950 },
  ],
  colorScheme: "dark light",
};

const skipLabel = { en: "Skip to content", tr: "İçeriğe geç" };

export function RootDocument({ lang, children }) {
  return (
    // data-theme is set by the init script before hydration.
    <html lang={lang} className="h-full" suppressHydrationWarning>
      {/* Rendered by the root layouts, so a plain <head> is right here. */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) inject
          attributes on <body> before hydration; ignore those attribute diffs. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-sm focus:bg-electric-500 focus:px-4 focus:py-2 focus:text-white"
        >
          {skipLabel[lang] ?? skipLabel.en}
        </a>
        <AppProviders>
          {children}
          <CloudflareAnalytics />
        </AppProviders>
      </body>
    </html>
  );
}
