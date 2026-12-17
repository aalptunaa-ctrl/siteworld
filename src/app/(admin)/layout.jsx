/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@/app/globals.css";

/**
 * Root layout for the operator's stats page. Deliberately bare: no analytics
 * beacon (it would report the secret path), no theme script, no providers.
 */

/** @type {import("next").Metadata} */
export const metadata = {
  title: "SiteWorld · Ops",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "same-origin",
};

export default function AdminRootLayout({ children }) {
  return (
    <html lang="tr" className="h-full">
      <body className="min-h-full bg-night-950 text-ink-50 antialiased">{children}</body>
    </html>
  );
}
