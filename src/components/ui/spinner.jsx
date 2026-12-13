/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { cn } from "@/lib/utils";

export function Spinner({ className, label = "Loading", ...props }) {
  return (
    <span role="status" className={cn("inline-flex items-center", className)} {...props}>
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-electric-500/25 border-t-cyan-400 motion-reduce:animate-none"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
