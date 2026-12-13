/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { readabilityBand, simhashDistance } from "../crawler/text-stats.js";

import { finding } from "./catalog.js";

/**
 * Content findings from deterministic text statistics computed at crawl
 * time (crawler/text-stats.js). No AI and no grammar judgement.
 */

const MIN_WORDS = 100; // below this the seo "thin content" rule covers the page
const VERY_DIFFICULT = 30;
const LONG_AVG_SENTENCE = 25;
const LONG_PARAGRAPHS = 3;
const NEAR_DUPLICATE_BITS = 3;
const STALE_YEARS = 3;

export function contentPageFindings(page, ctx, { now = Date.now() } = {}) {
  const c = page.meta?.tech?.content;
  if (!c || c.words < MIN_WORDS) return [];
  const out = [];
  const pageId = page.id;
  const url = page.final_url;

  if (c.readability && c.readability.score < VERY_DIFFICULT) {
    const formula = c.readability.formula === "atesman" ? "Ateşman (Turkish)" : "Flesch Reading Ease";
    out.push(
      finding("readability-low", {
        pageId,
        confidence: c.readability.approximate ? 0.7 : 0.9,
        evidence: {
          url,
          value: `${formula} ${c.readability.score} — ${readabilityBand(c.readability.score)}`,
          expected: "30 or higher (50+ for general audiences)",
          items: c.longSentenceSamples,
        },
      }),
    );
  }
  if (c.avgSentenceWords !== null && c.avgSentenceWords > LONG_AVG_SENTENCE && c.sentences >= 5) {
    out.push(
      finding("long-sentences", {
        pageId,
        evidence: {
          url,
          value: `${c.avgSentenceWords} words per sentence on average; ${c.longSentences} over 30 words`,
          expected: `under ${LONG_AVG_SENTENCE}`,
          items: c.longSentenceSamples,
        },
      }),
    );
  }
  if (c.longParagraphs >= LONG_PARAGRAPHS) {
    out.push(
      finding("long-paragraphs", {
        pageId,
        evidence: { url, value: `${c.longParagraphs} paragraphs over 150 words` },
      }),
    );
  }

  if (c.simhash && ctx.simhashes) {
    const similar = [];
    for (const other of ctx.simhashes) {
      if (other.id === pageId || other.hash === page.content_hash) continue; // exact duplicates: technical rule
      if (simhashDistance(c.simhash, other.simhash) <= NEAR_DUPLICATE_BITS) similar.push(other.url);
    }
    if (similar.length)
      out.push(
        finding("near-duplicate-content", {
          pageId,
          confidence: 0.8,
          evidence: { url, items: similar.slice(0, 10) },
        }),
      );
  }

  const declared = c.modified ?? c.published;
  const at = declared ? Date.parse(declared) : Number.NaN;
  if (Number.isFinite(at) && now - at > STALE_YEARS * 365.25 * 86_400_000) {
    out.push(
      finding("content-stale", {
        pageId,
        confidence: 0.6,
        evidence: {
          url,
          value: `${c.modified ? "modified" : "published"} ${declared.slice(0, 10)}`,
          expected: `reviewed within ${STALE_YEARS} years`,
        },
      }),
    );
  }
  return out;
}

/** Pages with a SimHash, for near-duplicate comparison. */
export function simhashIndex(pages) {
  return pages
    .filter((p) => p.meta?.tech?.content?.simhash && p.meta.tech.content.words >= MIN_WORDS)
    .map((p) => ({ id: p.id, url: p.final_url, hash: p.content_hash, simhash: p.meta.tech.content.simhash }));
}
