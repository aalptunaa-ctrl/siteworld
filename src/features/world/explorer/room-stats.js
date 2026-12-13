/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/** "What's in this room", counted from its real items, as lines for the plaque. */
export function statLines(stats, t, analysis) {
  const parts = [
    [stats.products, "{n} products"],
    [stats.cards, "{n} cards"],
    [stats.images, "{n} images"],
    [stats.videos, "{n} videos"],
    [stats.stats, "{n} statistics"],
    [stats.faqs, "{n} questions"],
    [stats.forms, "{n} forms"],
    [stats.links, "{n} links"],
    [stats.words, "{n} words"],
  ];
  const lines = parts.filter(([n]) => n > 0).map(([n, key]) => t(key, { n }));
  if (analysis) lines.push(t("{n} findings", { n: stats.findings }));
  return lines;
}
