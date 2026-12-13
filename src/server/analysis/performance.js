/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { finding } from "./catalog.js";

/** Lab measurement → findings (mobile profile preferred, as phones are slower). */
export function performanceFindings(pageId, url, runs, tech) {
  const out = [];
  const run = runs.mobile ?? runs.desktop;
  if (run) {
    const m = run.metrics;
    const label = `${run.device} lab run`;
    const metricFinding = (rule, value, unit, threshold, bad) => {
      if (value === null || value <= threshold) return;
      out.push(
        finding(rule, {
          pageId,
          source: "measured",
          detectedBy: "browser-lab",
          confidence: 0.75,
          severity: value > bad ? "serious" : "moderate",
          evidence: { url, value: `${value}${unit} (${label})`, expected: `≤ ${threshold}${unit}` },
        }),
      );
    };
    const mobile = run.device === "mobile";
    metricFinding("lcp-slow", m.lcp, " ms", mobile ? 2500 : 1200, mobile ? 4000 : 2400);
    metricFinding("fcp-slow", m.fcp, " ms", mobile ? 1800 : 934, mobile ? 3000 : 1600);
    metricFinding("tbt-high", m.tbt, " ms", mobile ? 200 : 150, mobile ? 600 : 350);
    metricFinding("cls-high", m.cls, "", 0.1, 0.25);
    if (run.renderBlocking.length) {
      out.push(
        finding("render-blocking-resources", {
          pageId,
          source: "measured",
          detectedBy: "browser-lab",
          confidence: 0.85,
          evidence: {
            url,
            items: run.renderBlocking.map((r) => `${r.url} (${Math.round(r.bytes / 1024)} KB, ${r.ms} ms)`),
          },
        }),
      );
    }
    if (run.largeImages.length) {
      const legacy = run.largeImages.filter((i) => i.legacyFormat).length;
      out.push(
        finding("large-images", {
          pageId,
          source: "measured",
          detectedBy: "browser-lab",
          confidence: 0.9,
          evidence: {
            url,
            items: run.largeImages.map((i) => `${Math.round(i.bytes / 1024)} KB ${i.url}`),
            value: legacy
              ? `${legacy} in JPEG/PNG/GIF — WebP/AVIF would usually be smaller (estimate)`
              : null,
          },
        }),
      );
    }
    if (run.uncompressed.length) {
      out.push(
        finding("uncompressed-resources", {
          pageId,
          source: "estimate",
          detectedBy: "browser-lab",
          confidence: 0.6,
          evidence: { url, items: run.uncompressed.map((r) => `${Math.round(r.bytes / 1024)} KB ${r.url}`) },
        }),
      );
    }
    if (run.totalBytes > 3 * 1024 * 1024) {
      out.push(
        finding("heavy-page", {
          pageId,
          source: "measured",
          detectedBy: "browser-lab",
          severity: run.totalBytes > 6 * 1024 * 1024 ? "serious" : "moderate",
          evidence: {
            url,
            value: `${(run.totalBytes / 1024 / 1024).toFixed(1)} MB in ${run.requests} requests`,
          },
        }),
      );
    }
    const thirdRequests = run.thirdParty.reduce((s, t) => s + t.requests, 0);
    if (thirdRequests > 20) {
      out.push(
        finding("third-party-heavy", {
          pageId,
          source: "measured",
          detectedBy: "browser-lab",
          confidence: 0.8,
          evidence: {
            url,
            value: `${thirdRequests} requests to ${run.thirdParty.length}+ domains`,
            items: run.thirdParty.map((t) => `${t.host}: ${t.requests} requests`),
          },
        }),
      );
    }
  }
  if (tech && tech.imagesWithoutDimensions > 0) {
    out.push(
      finding("images-without-dimensions", {
        pageId,
        evidence: {
          url,
          value: `${tech.imagesWithoutDimensions} image${tech.imagesWithoutDimensions === 1 ? "" : "s"}`,
        },
        confidence: 0.7,
      }),
    );
  }
  return out;
}
