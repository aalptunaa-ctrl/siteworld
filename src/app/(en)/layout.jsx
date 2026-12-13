/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. MIT License. */

import { RootDocument, rootMetadata, rootViewport } from "@/components/layout/root-document";

export const metadata = rootMetadata;
export const viewport = rootViewport;

/** Root layout for every English page and the 3D world. */
export default function EnglishRootLayout({ children }) {
  return <RootDocument lang="en">{children}</RootDocument>;
}
