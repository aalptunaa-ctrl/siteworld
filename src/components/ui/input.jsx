/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { cn } from "@/lib/utils";

export function Input({ className, type = "text", ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-sm border border-input bg-night-800/70 px-3 text-sm text-ink-50",
        "transition-[border-color,box-shadow] duration-150 placeholder:text-ink-400",
        "hover:border-line-strong focus-visible:border-electric-400 focus-visible:outline-none",
        "focus-visible:ring-3 focus-visible:ring-electric-500/25",
        "aria-invalid:border-danger aria-invalid:ring-danger/20",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "file:border-0 file:bg-transparent file:text-sm file:font-medium",
        className,
      )}
      {...props}
    />
  );
}
