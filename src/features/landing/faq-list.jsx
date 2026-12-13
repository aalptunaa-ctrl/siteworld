/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1];

/** Accordion with animated height; one answer open at a time. */
export function FaqList({ items }) {
  const [open, setOpen] = useState(0);
  const base = useId();
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map(([q, a], i) => {
        const isOpen = open === i;
        return (
          <li key={q}>
            <h3 className="font-sans text-base font-medium tracking-normal">
              <button
                type="button"
                id={`${base}-q${i}`}
                aria-expanded={isOpen}
                aria-controls={`${base}-a${i}`}
                onClick={() => setOpen(isOpen ? -1 : i)}
                className="group flex w-full items-center justify-between gap-6 py-5 text-left text-ink-50 transition-colors hover:text-amber-300"
              >
                <span className="flex gap-4">
                  <span className="tabular mt-0.5 font-mono text-xs text-ink-500">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {q}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative flex size-7 shrink-0 items-center justify-center rounded-full border transition-[border-color,background-color] duration-300",
                    isOpen ? "border-amber-400/60 bg-amber-400/10" : "border-line-strong",
                  )}
                >
                  <span className="absolute h-px w-3 bg-current" />
                  <span
                    className={cn(
                      "absolute h-3 w-px bg-current transition-transform duration-300 ease-out",
                      isOpen && "scale-y-0",
                    )}
                  />
                </span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen ? (
                <motion.div
                  id={`${base}-a${i}`}
                  role="region"
                  aria-labelledby={`${base}-q${i}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.4, ease: EASE }}
                  className="overflow-hidden"
                >
                  <p className="max-w-2xl pb-6 pl-9 text-ink-200">{a}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
