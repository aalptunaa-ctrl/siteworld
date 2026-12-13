/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. MIT License. */

import { RootDocument, rootMetadata, rootViewport } from "@/components/layout/root-document";
import { SiteChrome } from "@/components/layout/site-chrome";
import { NotFoundScreen } from "@/components/layout/not-found-screen";

export const metadata = { ...rootMetadata, title: "Page not found" };
export const viewport = rootViewport;

/** 404 for addresses that match no route (there are two root layouts). */
export default function GlobalNotFound() {
  return (
    <RootDocument lang="en">
      <SiteChrome>
        <NotFoundScreen />
      </SiteChrome>
    </RootDocument>
  );
}
