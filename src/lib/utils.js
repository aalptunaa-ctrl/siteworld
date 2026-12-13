/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge class names, resolving Tailwind conflicts (shadcn/ui convention). */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/** @param {number} value @param {number} min @param {number} max */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Shorten a URL for compact UI (tooltips, lists) without losing the path. */
export function shortUrl(url, maxLength = 48) {
  let display = url;
  try {
    const parsed = new URL(url);
    display = `${parsed.hostname}${parsed.pathname === "/" ? "" : parsed.pathname}`;
  } catch {
    // Not an absolute URL — show it as given.
  }
  if (display.length <= maxLength) return display;
  const keep = maxLength - 1;
  const head = Math.ceil(keep * 0.6);
  return `${display.slice(0, head)}…${display.slice(display.length - (keep - head))}`;
}

/** Path part of a URL ("/" for the root), or the input when it isn't a URL. */
export function urlPath(url) {
  try {
    return new URL(url).pathname || "/";
  } catch {
    return url;
  }
}

const numberFormat = new Intl.NumberFormat("en-US");
/** @param {number} value */
export function formatNumber(value) {
  return numberFormat.format(value);
}
