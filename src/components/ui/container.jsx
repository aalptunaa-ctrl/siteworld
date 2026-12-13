/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { cn } from "@/lib/utils";

const widths = {
  site: "max-w-site",
  narrow: "max-w-narrow",
  full: "max-w-none",
};

/**
 * Responsive page container: 16px gutter on phones, wider on larger screens.
 * `width="narrow"` caps line length for reading-heavy pages.
 */
export function Container({ as: Comp = "div", width = "site", className, ...props }) {
  return <Comp className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8", widths[width], className)} {...props} />;
}
