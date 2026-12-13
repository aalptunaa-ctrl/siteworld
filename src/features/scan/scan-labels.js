/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

export const statusTone = {
  queued: "neutral",
  running: "info",
  completed: "success",
  failed: "danger",
  cancelled: "warning",
};
export const statusLabel = {
  queued: "Queued",
  running: "Running",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};
export const stageSteps = [
  ["queued", "Queued"],
  ["initializing", "Reading robots.txt"],
  ["discovering", "Reading sitemaps"],
  ["crawling", "Crawling pages"],
  ["analyzing", "Analyzing"],
  ["completed", "Done"],
];

const formats = {
  en: new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }),
  tr: new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }),
};
export const formatDateTime = (iso, locale = "en") =>
  iso ? (formats[locale] ?? formats.en).format(new Date(iso)) : "—";
