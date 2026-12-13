/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { RootDocument, rootMetadata, rootViewport } from "@/components/layout/root-document";
import { SiteChrome } from "@/components/layout/site-chrome";

export const metadata = { ...rootMetadata, openGraph: { ...rootMetadata.openGraph, locale: "tr_TR" } };
export const viewport = rootViewport;

/**
 * Root layout for the Turkish pages, so /tr is served as <html lang="tr">.
 * Moving between this and the English root layout is a full page load.
 */
export default function TurkishRootLayout({ children }) {
  return (
    <RootDocument lang="tr">
      <SiteChrome>{children}</SiteChrome>
    </RootDocument>
  );
}
