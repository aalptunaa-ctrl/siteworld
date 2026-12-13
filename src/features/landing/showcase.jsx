/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { Pause, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1];
const SLIDE_MS = 6500;

/**
 * Tabbed gallery of real product screens (the fictional demo city).
 * WAI-ARIA tabs: arrow keys move between tabs, the panel follows. Advances on
 * its own every few seconds, pauses on hover and focus, and has a pause
 * button (WCAG 2.2.2); with reduced motion it never advances by itself.
 */
export function Showcase({ tabs, labels }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const reduced = useReducedMotion();
  const base = useId();
  const refs = useRef([]);
  const tab = tabs[active];
  const running = !paused && !hovered && !reduced;

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % tabs.length), SLIDE_MS);
    return () => clearTimeout(id);
  }, [running, active, tabs.length]);

  const onKeyDown = (event) => {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (active + delta + tabs.length) % tabs.length;
    setActive(next);
    refs.current[next]?.focus();
  };

  // Gentle 3D tilt of the screen towards the pointer.
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 120, damping: 18 });
  const sry = useSpring(ry, { stiffness: 120, damping: 18 });
  const onTilt = (e) => {
    if (reduced) return;
    const r = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 5);
    rx.set(((e.clientY - r.top) / r.height - 0.5) * -4);
  };

  return (
    <div
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => {
        setHovered(false);
        rx.set(0);
        ry.set(0);
      }}
      onFocus={() => setHovered(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHovered(false);
      }}
    >
      <div className="flex items-center justify-center gap-2">
        <div
          role="tablist"
          aria-orientation="horizontal"
          onKeyDown={onKeyDown}
          className="flex max-w-full [scrollbar-width:none] gap-1 overflow-x-auto rounded-full border border-line-strong bg-night-850/80 p-1 shadow-sm backdrop-blur"
        >
          {tabs.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={i === active}
              aria-controls={`${base}-panel`}
              tabIndex={i === active ? 0 : -1}
              onClick={() => setActive(i)}
              className={cn(
                "relative shrink-0 rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-300",
                i === active ? "text-night-950" : "text-ink-200 hover:text-ink-50",
              )}
            >
              {i === active ? (
                <motion.span
                  layoutId={`${base}-pill`}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 -z-0 overflow-hidden rounded-full bg-ink-50"
                >
                  {/* Time left on this slide. */}
                  {running ? (
                    <motion.span
                      key={`${active}-progress`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: SLIDE_MS / 1000, ease: "linear" }}
                      className="absolute inset-x-3 bottom-1 h-0.5 origin-left rounded-full bg-amber-500"
                    />
                  ) : null}
                </motion.span>
              ) : null}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
        {reduced ? null : (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? labels.play : labels.pause}
            title={paused ? labels.play : labels.pause}
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong bg-night-850/80 text-ink-200 transition-colors hover:text-ink-50"
          >
            {paused ? (
              <Play aria-hidden="true" className="size-3.5" />
            ) : (
              <Pause aria-hidden="true" className="size-3.5" />
            )}
          </button>
        )}
      </div>

      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${tab.id}`}
        aria-live="polite"
        className="mt-10 grid items-center gap-10 lg:grid-cols-[1fr_2.3fr]"
      >
        <div className="relative min-h-40">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab.id}
              initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <p className="tabular font-mono text-xs text-amber-400">
                {String(active + 1).padStart(2, "0")} / {String(tabs.length).padStart(2, "0")}
              </p>
              <h3 className="mt-3 text-2xl sm:text-3xl">{tab.title}</h3>
              <p className="mt-3 text-ink-200">{tab.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="[perspective:1400px]" onPointerMove={onTilt}>
          <motion.div
            style={{ rotateX: srx, rotateY: sry }}
            className="relative overflow-hidden rounded-xl border border-line-strong bg-night-950 shadow-[0_40px_120px_-40px_rgb(0_0_0/0.8)] ring-1 ring-white/5"
          >
            <div className="flex items-center gap-3 border-b border-line bg-night-850/90 px-4 py-2.5">
              <span className="flex gap-1" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 rounded-full bg-ink-500/60" />
                ))}
              </span>
              <span className="truncate rounded-full bg-night-800 px-3 py-0.5 font-mono text-[11px] text-ink-400">
                siteworld / world / halden-outdoor.example
              </span>
            </div>
            <div className="relative aspect-[16/10]">
              {tabs.map((t, i) => (
                <Image
                  key={t.id}
                  src={t.image}
                  alt={i === active ? t.alt : ""}
                  aria-hidden={i === active ? undefined : true}
                  fill
                  sizes="(min-width: 1024px) 800px, 100vw"
                  className={cn(
                    "object-cover object-top transition-[opacity,transform] duration-[900ms] ease-out",
                    i === active ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
                  )}
                  priority={i === 0}
                />
              ))}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-night-950/30 via-transparent to-transparent"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
