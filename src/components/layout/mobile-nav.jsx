/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId } from "react";

import { Button } from "@/components/ui/button";
import { useUiStore } from "@/stores/ui-store";

import { LanguageSwitcher } from "./language-switcher";

/** Disclosure-pattern menu for small screens. Closes on navigation and Escape. */
export function MobileNav({ items, labels, locale, navigate = true }) {
  const open = useUiStore((s) => s.mobileNavOpen);
  const toggle = useUiStore((s) => s.toggleMobileNav);
  const setOpen = useUiStore((s) => s.setMobileNavOpen);
  const pathname = usePathname();
  const menuId = useId();

  // Close when the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <div className="lg:hidden">
      <Button
        variant="ghost"
        size="icon"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? labels.menuClose : labels.menuOpen}
        onClick={toggle}
      >
        {open ? <X /> : <Menu />}
      </Button>
      <AnimatePresence>
        {open ? (
          <motion.nav
            id={menuId}
            aria-label="Main"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-0 top-full border-b border-line bg-night-850 px-4 pt-2 pb-6 shadow-lg"
          >
            <ul className="flex flex-col divide-y divide-line">
              {items.map((item, i) => (
                <motion.li
                  key={item.key}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.03 * i, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Link
                    href={item.href}
                    className="group flex items-baseline gap-3 px-1 py-3.5 font-display text-lg font-semibold text-ink-50 transition-colors hover:text-amber-400"
                    onClick={() => setOpen(false)}
                  >
                    <span className="tabular font-mono text-xs font-normal text-ink-500">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {item.label}
                  </Link>
                </motion.li>
              ))}
            </ul>
            <LanguageSwitcher
              locale={locale}
              label={labels.language}
              navigate={navigate}
              className="mt-4 w-fit sm:hidden"
            />
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
