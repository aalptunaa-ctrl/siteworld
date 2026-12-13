/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { compareVersions, SIGNATURES, VULNERABLE_LIBRARIES } from "./tech-signatures.js";

/**
 * Detect technologies from stored crawl data: headers, cookie names,
 * generator meta, script/stylesheet URLs and HTML markers. Every result
 * carries the signals that matched and a confidence; nothing is inferred
 * beyond them.
 *
 * @param {object[]} pages Crawled page rows (with meta.headers and meta.tech.signals).
 * @returns {{ name: string, category: string, version: string | null, confidence: number,
 *   evidence: string[], pages: number }[]}
 */
export function detectTechnologies(pages) {
  const found = new Map();
  for (const page of pages) {
    const headers = page.meta?.headers ?? {};
    const signals = page.meta?.tech?.signals;
    const cookies = (headers.cookies ?? []).map((c) => c.name);
    const seenOnPage = new Set();
    for (const sig of SIGNATURES) {
      const evidence = [];
      let version = null;
      let strong = false;
      const take = (m) => {
        const v = m?.slice(1).find(Boolean);
        if (v && !version && /^\d+(\.\d+)*$/.test(v)) version = v;
      };
      for (const [name, re] of Object.entries(sig.header ?? {})) {
        const value = headers[name];
        const m = value ? re.exec(value) : null;
        if (m) {
          evidence.push(`header ${name}: ${value.slice(0, 80)}`);
          take(m);
          strong = true;
        }
      }
      if (sig.cookie) {
        const c = cookies.find((n) => sig.cookie.test(n));
        if (c) evidence.push(`cookie ${c}`);
      }
      if (sig.generator && signals?.generator) {
        const m = sig.generator.exec(signals.generator);
        if (m) {
          evidence.push(`generator: ${signals.generator}`);
          take(m);
          strong = true;
        }
      }
      for (const [kind, list] of [
        ["script", signals?.scripts],
        ["style", signals?.styles],
      ]) {
        const re = sig[kind];
        if (!re || !list) continue;
        for (const u of list) {
          const m = re.exec(u);
          if (m) {
            evidence.push(`${kind} ${u}`);
            take(m);
            break;
          }
        }
      }
      for (const id of sig.html ?? []) if (signals?.markers?.includes(id)) evidence.push(`html marker ${id}`);
      if (evidence.length === 0 || seenOnPage.has(sig.name)) continue;
      seenOnPage.add(sig.name);

      const base = sig.confidence ?? 0.9;
      const confidence = strong ? Math.max(base, 0.95) : Math.min(1, base + 0.05 * (evidence.length - 1));
      const prev = found.get(sig.name);
      if (!prev) {
        found.set(sig.name, {
          name: sig.name,
          category: sig.category,
          version,
          confidence: round2(confidence),
          evidence: evidence.slice(0, 4),
          pages: 1,
        });
      } else {
        prev.pages++;
        prev.version ??= version;
        prev.confidence = round2(Math.max(prev.confidence, confidence));
        for (const e of evidence)
          if (prev.evidence.length < 4 && !prev.evidence.includes(e)) prev.evidence.push(e);
      }
    }
  }
  return [...found.values()].sort((a, b) => b.confidence - a.confidence || b.pages - a.pages);
}

/**
 * Detected libraries whose version falls in a documented vulnerable or
 * end-of-life range. Versions come from file URLs; without a version only
 * end-of-life products (whole product affected) are reported.
 */
export function vulnerableLibraries(technologies) {
  const out = [];
  for (const t of technologies) {
    for (const v of VULNERABLE_LIBRARIES.filter((x) => x.name === t.name)) {
      const endOfLife = v.below === "999";
      if (!t.version && !endOfLife) continue;
      if (t.version) {
        if (v.from && compareVersions(t.version, v.from) < 0) continue;
        if (compareVersions(t.version, v.below) >= 0) continue;
      }
      out.push({ name: t.name, version: t.version, advisory: v.advisory, evidence: t.evidence, endOfLife });
      break;
    }
  }
  return out;
}

const round2 = (n) => Math.round(n * 100) / 100;
