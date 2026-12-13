/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { SiteChrome } from "@/components/layout/site-chrome";
import { NotFoundScreen } from "@/components/layout/not-found-screen";

export const metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <SiteChrome>
      <NotFoundScreen />
    </SiteChrome>
  );
}
