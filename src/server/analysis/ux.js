/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { finding } from "./catalog.js";

/**
 * UX and mobile findings.
 *
 * - Static rules (every HTML page): navigation present, link count,
 *   autoplaying sound, viewport meta.
 * - Layout rules (sampled pages, measured in Chrome at six viewports):
 *   horizontal overflow, small text on phones, overlays and tall sticky bars.
 *   Each cites the viewport and the screenshot taken there.
 */

const TOO_MANY_LINKS = 300;
const SMALL_TEXT_SHARE = 0.2;
const MIN_TEXT_CHARS = 200;
const OVERLAY_COVERAGE = 0.3;
const TALL_BAR = 0.25;
const LARGE_SITE = 50;

export function uxPageFindings(page) {
  const facts = page.meta?.tech?.ux;
  if (!facts) return [];
  const out = [];
  const pageId = page.id;
  const url = page.final_url;
  if (!facts.hasNav && facts.links > 0)
    out.push(
      finding("no-navigation", {
        pageId,
        confidence: 0.7,
        evidence: { url, value: "no <nav> and no menu links found" },
      }),
    );
  if (facts.links > TOO_MANY_LINKS)
    out.push(
      finding("too-many-links", {
        pageId,
        evidence: { url, value: `${facts.links} links`, expected: `under ${TOO_MANY_LINKS}` },
      }),
    );
  if (facts.autoplayMedia > 0)
    out.push(
      finding("autoplay-media", { pageId, evidence: { url, value: `${facts.autoplayMedia} element(s)` } }),
    );
  return out;
}

export function mobilePageFindings(page) {
  const viewport = page.meta?.tech?.viewport;
  if (!viewport) return []; // "missing-viewport" (technical analyzer) covers it
  if (/width\s*=\s*device-width/i.test(viewport)) return [];
  return [
    finding("viewport-not-device-width", {
      pageId: page.id,
      evidence: { url: page.final_url, html: `<meta name="viewport" content="${viewport.slice(0, 200)}">` },
    }),
  ];
}

export function uxSiteFindings(ctx) {
  const withFacts = ctx.analyzable.filter((p) => p.meta?.tech?.ux);
  if (withFacts.length < LARGE_SITE || withFacts.some((p) => p.meta.tech.ux.hasSearch)) return [];
  return [
    finding("no-site-search", {
      confidence: 0.6,
      evidence: { value: `no search field on ${withFacts.length} crawled pages` },
    }),
  ];
}

/**
 * @param {{ viewport: object, layout?: object, error?: string }[]} captures
 * @param {Map<string, string>} shotIds viewport id → artifact id
 */
export function layoutFindings(pageId, url, captures, shotIds = new Map()) {
  const out = [];
  const ok = captures.filter((c) => c.layout);
  const ref = (c) => ({ viewport: c.viewport.id, screenshot: shotIds.get(c.viewport.id) ?? null });

  const overflowing = ok.filter((c) => c.layout.overflow);
  if (overflowing.length) {
    const first = overflowing[0];
    const onPhone = overflowing.some((c) => c.viewport.kind === "mobile");
    out.push(
      finding("horizontal-scroll", {
        pageId,
        source: "measured",
        detectedBy: "browser-lab",
        severity: onPhone ? "serious" : "moderate",
        evidence: {
          url,
          value: overflowing
            .map((c) => `${c.viewport.label} ${c.viewport.width}px: page is ${c.layout.scrollWidth}px wide`)
            .join("; "),
          expected: "no wider than the viewport",
          nodes: first.layout.offenders.map((o) => ({
            target: o.selector,
            html: `right edge at ${o.right}px, width ${o.width}px (viewport ${first.viewport.width}px)`,
          })),
          ...ref(first),
        },
      }),
    );
  }

  const phones = ok.filter((c) => c.viewport.kind === "mobile");
  const smallText = phones.find(
    (c) =>
      c.layout.text.total >= MIN_TEXT_CHARS && c.layout.text.small / c.layout.text.total > SMALL_TEXT_SHARE,
  );
  if (smallText) {
    const share = Math.round((smallText.layout.text.small / smallText.layout.text.total) * 100);
    out.push(
      finding("small-text", {
        pageId,
        source: "measured",
        detectedBy: "browser-lab",
        evidence: {
          url,
          value: `${share}% of visible text is under 12px on screen at ${smallText.viewport.width}px${
            smallText.layout.scale && smallText.layout.scale < 1
              ? ` (page zoomed out to ${Math.round(smallText.layout.scale * 100)}%)`
              : ""
          }`,
          expected: `under ${SMALL_TEXT_SHARE * 100}%`,
          nodes: smallText.layout.text.samples.map((s) => ({
            target: s.selector,
            html: `${s.fontSize}px — “${s.text}”`,
          })),
          ...ref(smallText),
        },
      }),
    );
  }

  const phone = phones.find((c) => c.viewport.id === "phone") ?? phones[0];
  if (phone) {
    const vh = phone.layout.vh;
    const bars = phone.layout.fixed.filter((f) => f.top <= 5 && f.height <= vh * 0.5);
    const overlays = phone.layout.fixed.filter(
      (f) => f.position === "fixed" && f.coverage >= OVERLAY_COVERAGE && !bars.includes(f),
    );
    if (overlays.length) {
      const o = overlays.sort((a, b) => b.coverage - a.coverage)[0];
      out.push(
        finding("overlay-on-load", {
          pageId,
          source: "measured",
          detectedBy: "browser-lab",
          confidence: 0.7,
          evidence: {
            url,
            value: `${o.position} element covers ${Math.round(o.coverage * 100)}% of a ${phone.viewport.width}×${vh} screen`,
            nodes: [{ target: o.selector, html: `top ${o.top}px, ${o.width}×${o.height}px` }],
            ...ref(phone),
          },
        }),
      );
    }
    const tall = bars.find((b) => b.height > vh * TALL_BAR);
    if (tall) {
      out.push(
        finding("sticky-header-tall", {
          pageId,
          source: "measured",
          detectedBy: "browser-lab",
          confidence: 0.8,
          evidence: {
            url,
            value: `${tall.position} bar is ${tall.height}px of a ${vh}px screen (${Math.round((tall.height / vh) * 100)}%)`,
            expected: `under ${TALL_BAR * 100}%`,
            nodes: [{ target: tall.selector, html: `${tall.width}×${tall.height}px` }],
            ...ref(phone),
          },
        }),
      );
    }
  }
  return out;
}
