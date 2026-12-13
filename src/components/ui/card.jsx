/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

const cardVariants = cva("rounded-md border text-card-foreground", {
  variants: {
    surface: {
      /** Solid surface for content on regular pages. */
      solid: "border-line bg-night-850 shadow-md",
      /** Translucent HUD panel that floats over the 3D world. */
      glass: "glass border-line-strong shadow-lg",
      /** Low-emphasis grouping inside another surface. */
      inset: "border-line bg-night-900/60",
    },
  },
  defaultVariants: { surface: "solid" },
});

export function Card({ className, surface, ...props }) {
  return <div data-slot="card" className={cn(cardVariants({ surface }), className)} {...props} />;
}

export function CardHeader({ className, ...props }) {
  return (
    <div data-slot="card-header" className={cn("flex flex-col gap-1.5 p-5 pb-3", className)} {...props} />
  );
}

export function CardTitle({ className, ...props }) {
  return <h3 data-slot="card-title" className={cn("text-lg font-semibold", className)} {...props} />;
}

export function CardDescription({ className, ...props }) {
  return <p data-slot="card-description" className={cn("text-sm text-ink-400", className)} {...props} />;
}

export function CardContent({ className, ...props }) {
  return <div data-slot="card-content" className={cn("px-5 pb-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center gap-2 border-t border-line px-5 py-3", className)}
      {...props}
    />
  );
}

export { cardVariants };
