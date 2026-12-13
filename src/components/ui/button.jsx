/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm font-medium whitespace-nowrap",
    "transition-[background-color,color,box-shadow,transform] duration-150 ease-out",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    "active:translate-y-px [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        /** The one action that matters on a surface. */
        // electric-600: white text needs 4.5:1 contrast (electric-500 gives 4.1).
        primary: "bg-electric-600 text-white shadow-sm hover:bg-electric-500 hover:shadow-glow",
        /** Secondary actions — quiet, outlined. */
        secondary:
          "border border-line-strong bg-night-800/60 text-ink-50 hover:border-electric-400/60 hover:bg-night-700",
        /** Toolbar and in-panel actions. */
        ghost: "text-ink-200 hover:bg-night-700 hover:text-ink-50",
        danger: "bg-danger/15 text-danger hover:bg-danger/25",
        link: "h-auto px-0 text-electric-300 underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
        "icon-sm": "size-8",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

/**
 * @param {object} props
 * @param {boolean} [props.asChild] Render the child element (e.g. a Next.js Link) with button styling.
 */
export function Button({ className, variant, size, asChild = false, type, ...props }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      // Default to type="button" so buttons inside forms never submit by accident.
      {...(asChild ? {} : { type: type ?? "button" })}
      {...props}
    />
  );
}

export { buttonVariants };
