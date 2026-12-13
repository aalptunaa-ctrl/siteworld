/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { cn } from "@/lib/utils";

/**
 * Shared layout for loading, error, empty and not-found states, so every
 * non-happy path looks deliberate and always offers a way forward.
 */
export function StatusScreen({ visual, title, description, actions, className }) {
  return (
    <section
      className={cn("bg-blueprint relative flex flex-1 items-center justify-center px-4 py-24", className)}
    >
      {/* Fade the grid toward the edges so the message stays the focus. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,var(--sw-night-950)_70%)]"
      />
      <div className="relative flex max-w-md flex-col items-center gap-4 text-center">
        {visual}
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
        {description ? <div className="text-ink-200">{description}</div> : null}
        {actions ? (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">{actions}</div>
        ) : null}
      </div>
    </section>
  );
}
