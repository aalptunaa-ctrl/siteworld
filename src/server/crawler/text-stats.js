/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { createHash } from "node:crypto";

/**
 * Deterministic text statistics for the content analyzer. No AI, no
 * guessing: readability is computed only for languages with a published
 * formula whose syllable rule we implement exactly:
 *
 * - English: Flesch Reading Ease (206.835 − 1.015·W/S − 84.6·Sy/W), syllables
 *   by a vowel-group heuristic (an approximation — stated as such in the UI).
 * - Turkish: Ateşman (1997) (198.825 − 40.175·Sy/W − 2.610·W/S); Turkish
 *   syllables equal vowel count, so this one is exact.
 *
 * Other languages: no readability score.
 */

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
const LONG_SENTENCE_WORDS = 30;
const LONG_PARAGRAPH_WORDS = 150;

/**
 * @param {string[]} paragraphs Text blocks of the main content (p, li, td, …).
 * @param {string | null} lang The page's lang attribute.
 */
export function textStats(paragraphs, lang) {
  const text = paragraphs.join("\n");
  const sentences = splitSentences(paragraphs);
  const words = text.match(WORD) ?? [];
  const language = baseLanguage(lang);
  const sentenceLengths = sentences.map((s) => (s.match(WORD) ?? []).length).filter((n) => n > 0);
  const longSentences = sentences
    .filter((s) => (s.match(WORD) ?? []).length > LONG_SENTENCE_WORDS)
    .map((s) => s.slice(0, 160));
  const paragraphWords = paragraphs.map((p) => (p.match(WORD) ?? []).length);

  let syllables = null;
  if (language === "en") syllables = words.reduce((s, w) => s + englishSyllables(w), 0);
  if (language === "tr") syllables = words.reduce((s, w) => s + turkishSyllables(w), 0);

  return {
    language,
    words: words.length,
    sentences: sentenceLengths.length,
    avgSentenceWords: sentenceLengths.length
      ? round1(sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length)
      : null,
    longSentences: longSentences.length,
    longSentenceSamples: longSentences.slice(0, 3),
    paragraphs: paragraphs.length,
    longParagraphs: paragraphWords.filter((n) => n > LONG_PARAGRAPH_WORDS).length,
    readability: readability(language, words.length, sentenceLengths.length, syllables),
    simhash: simhash(words.map((w) => w.toLowerCase())),
  };
}

export function readability(language, words, sentences, syllables) {
  if (syllables === null || words < 100 || sentences < 3) return null;
  const wps = words / sentences;
  const spw = syllables / words;
  if (language === "en")
    return { formula: "flesch", score: round1(206.835 - 1.015 * wps - 84.6 * spw), approximate: true };
  if (language === "tr")
    return { formula: "atesman", score: round1(198.825 - 40.175 * spw - 2.61 * wps), approximate: false };
  return null;
}

/** Reading-ease bands shared by both formulas (higher = easier). */
export function readabilityBand(score) {
  if (score >= 70) return "easy";
  if (score >= 50) return "fairly difficult";
  if (score >= 30) return "difficult";
  return "very difficult";
}

export function baseLanguage(lang) {
  return lang ? lang.toLowerCase().split(/[-_]/)[0] : null;
}

function splitSentences(paragraphs) {
  const out = [];
  for (const p of paragraphs) {
    // Split on sentence-final punctuation followed by space and a capital/digit.
    for (const s of p.split(/(?<=[.!?…])\s+(?=[\p{Lu}\p{N}"“'])/u)) {
      const t = s.trim();
      if (t) out.push(t);
    }
  }
  return out;
}

export function englishSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function turkishSyllables(word) {
  const m = word.toLocaleLowerCase("tr").match(/[aeıioöuüâîû]/g);
  return m ? m.length : 0;
}

/** 64-bit SimHash over word 3-shingles, as 16 hex chars. */
export function simhash(words) {
  if (words.length < 3) return null;
  const v = new Array(64).fill(0);
  for (let i = 0; i + 2 < words.length; i++) {
    const h = createHash("md5")
      .update(`${words[i]} ${words[i + 1]} ${words[i + 2]}`)
      .digest();
    for (let bit = 0; bit < 64; bit++) {
      const byte = h[bit >> 3];
      v[bit] += (byte >> (bit & 7)) & 1 ? 1 : -1;
    }
  }
  let hex = "";
  for (let nib = 0; nib < 16; nib++) {
    let n = 0;
    for (let b = 0; b < 4; b++) if (v[nib * 4 + b] > 0) n |= 1 << b;
    hex += n.toString(16);
  }
  return hex;
}

/** Hamming distance between two simhash hex strings (0–64). */
export function simhashDistance(a, b) {
  let d = 0;
  for (let i = 0; i < 16; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      d += x & 1;
      x >>= 1;
    }
  }
  return d;
}

const round1 = (n) => Math.round(n * 10) / 10;
