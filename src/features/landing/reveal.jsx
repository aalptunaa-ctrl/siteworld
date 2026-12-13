/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1];

/** Fade, rise and un-blur on scroll. Reduced motion is honoured via the app-wide MotionConfig. */
export function Reveal({ children, delay = 0, className, as = "div", y = 22 }) {
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, delay, ease: EASE }}
    >
      {children}
    </Comp>
  );
}

/**
 * A number that counts up when it scrolls into view. The real value is what
 * renders (server, no JS, reduced motion); the count only runs once visible.
 * Non-numeric values render as they are.
 */
export function CountUp({ value, className }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduced = useReducedMotion();
  const target = /^\d+$/.test(value) ? Number(value) : null;
  const animated = target !== null && target > 0 && !reduced;
  useEffect(() => {
    const el = ref.current;
    if (!animated || !inView || !el) return;
    // Writes the text directly: no re-render per frame.
    const controls = animate(0, target, {
      duration: 1.2,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = String(Math.round(v));
      },
    });
    return () => {
      controls.stop();
      el.textContent = String(target);
    };
  }, [animated, inView, target]);
  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}

/** A hairline that draws itself as its section scrolls through the viewport. */
export function ScrollLine({ className, vertical = false }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  return (
    <div ref={ref} aria-hidden="true" className={cn("overflow-hidden bg-line", className)}>
      <motion.div
        style={vertical ? { scaleY: progress } : { scaleX: progress }}
        className={cn(
          "size-full bg-gradient-to-r from-amber-400 via-electric-400 to-cyan-400",
          vertical ? "origin-top bg-gradient-to-b" : "origin-left",
        )}
      />
    </div>
  );
}

/**
 * A surface with a soft light that follows the pointer (and lights its
 * border). Pure decoration; keyboard focus gets the same ring as elsewhere.
 */
export function Spotlight({
  as: Comp = "div",
  className,
  children,
  tone = "var(--sw-electric-400)",
  ...props
}) {
  const ref = useRef(null);
  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - r.left}px`);
    el.style.setProperty("--y", `${e.clientY - r.top}px`);
  };
  return (
    <Comp
      ref={ref}
      onPointerMove={onMove}
      style={{ "--tone": tone }}
      className={cn("spotlight group/spot relative isolate overflow-hidden", className)}
      {...props}
    >
      {children}
    </Comp>
  );
}

/** Moves its content a little against the pointer, with a spring — depth for the hero city. */
export function PointerParallax({ children, className, strength = 14 }) {
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 60, damping: 20 });
  const sy = useSpring(y, { stiffness: 60, damping: 20 });
  const tx = useTransform(sx, (v) => v * strength);
  const ty = useTransform(sy, (v) => v * strength);
  useEffect(() => {
    if (reduced) return;
    const onMove = (e) => {
      x.set((e.clientX / window.innerWidth - 0.5) * -1);
      y.set((e.clientY / window.innerHeight - 0.5) * -1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced, x, y]);
  return (
    <motion.div style={{ x: tx, y: ty, scale: 1.04 }} className={className}>
      {children}
    </motion.div>
  );
}

/** Hand-drawn underline that draws in under a word. */
export function Underline({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 14"
      preserveAspectRatio="none"
      className={cn("pointer-events-none absolute -bottom-2 left-0 h-3 w-full", className)}
    >
      <motion.path
        d="M2 9 C 60 3, 120 3, 170 7 S 260 12, 298 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.1, delay: 0.55, ease: EASE }}
      />
    </svg>
  );
}
