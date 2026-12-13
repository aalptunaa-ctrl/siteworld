/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Code that runs inside the audited page. Kept as plain strings: Playwright
 * serializes evaluate() functions with toString(), and a bundler (Next.js
 * production build) may rewrite a function body to reference helpers that
 * don't exist in the page. Strings are never transformed.
 */

/** Installs observers for LCP, CLS (session windows) and long tasks before any page script runs. */
export const PERF_OBSERVERS = String.raw`(() => {
  const w = window;
  w.__sw = { lcp: 0, cls: 0, longTasks: [], sessionValue: 0, sessionStart: 0, sessionLast: 0 };
  const observe = (type, cb) => {
    try { new PerformanceObserver((list) => list.getEntries().forEach(cb)).observe({ type, buffered: true }); } catch (e) {}
  };
  observe("largest-contentful-paint", (e) => { w.__sw.lcp = e.startTime; });
  observe("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    const s = w.__sw;
    if (s.sessionValue && (e.startTime - s.sessionLast > 1000 || e.startTime - s.sessionStart > 5000)) s.sessionValue = 0;
    if (!s.sessionValue) s.sessionStart = e.startTime;
    s.sessionValue += e.value;
    s.sessionLast = e.startTime;
    s.cls = Math.max(s.cls, s.sessionValue);
  });
  observe("longtask", (e) => { w.__sw.longTasks.push([e.startTime, e.duration]); });
})();`;

/** Reads navigation/paint/resource timing and the observer results. */
export const PERF_COLLECT = String.raw`(() => {
  const nav = performance.getEntriesByType("navigation")[0];
  const paint = performance.getEntriesByName("first-contentful-paint")[0];
  const fcp = paint ? paint.startTime : null;
  const host = location.hostname.replace(/^www\./, "");
  const res = performance.getEntriesByType("resource").map((r) => {
    let h = "";
    try { h = new URL(r.name).hostname; } catch (e) {}
    return {
      url: r.name.slice(0, 300), type: r.initiatorType, transfer: r.transferSize, encoded: r.encodedBodySize,
      decoded: r.decodedBodySize, duration: r.duration, blocking: r.renderBlockingStatus === "blocking",
      thirdParty: h !== "" && !h.replace(/^www\./, "").endsWith(host), host: h,
    };
  });
  const s = window.__sw || { lcp: 0, cls: 0, longTasks: [] };
  const tbt = s.longTasks.filter((t) => fcp === null || t[0] >= fcp).reduce((sum, t) => sum + Math.max(0, t[1] - 50), 0);
  return {
    ttfb: nav ? nav.responseStart : null, domContentLoaded: nav ? nav.domContentLoadedEventEnd : null, load: nav ? nav.loadEventEnd : null,
    fcp, lcp: s.lcp || null, cls: Math.round(s.cls * 1000) / 1000, tbt: Math.round(tbt), documentTransfer: nav ? nav.transferSize : null, resources: res,
  };
})()`;

/**
 * Loads axe (with AMD/CommonJS loaders hidden, so it attaches to window.axe
 * even on RequireJS pages) and runs it, in one evaluation.
 */
export function axeRunScript(axeSource, tags) {
  return String.raw`(async () => {
  const w = window;
  const saved = { define: w.define, module: w.module, exports: w.exports };
  w.define = undefined; w.module = undefined; w.exports = undefined;
  try { (0, eval)(${JSON.stringify(axeSource)}); } finally { w.define = saved.define; w.module = saved.module; w.exports = saved.exports; }
  const r = await w.axe.run(document, { runOnly: { type: "tag", values: ${JSON.stringify(tags)} }, resultTypes: ["violations", "incomplete"] });
  const trim = (items) => items.map((v) => ({
    id: v.id, impact: v.impact, help: v.help, description: v.description, helpUrl: v.helpUrl, tags: v.tags,
    nodes: v.nodes.slice(0, 10).map((n) => ({ target: n.target.join(" "), html: n.html.slice(0, 400), summary: (n.failureSummary || "").slice(0, 500) })),
    nodeCount: v.nodes.length,
  }));
  return { violations: trim(r.violations), incomplete: trim(r.incomplete), passes: r.passes.length, engine: r.testEngine.version };
})()`;
}

/**
 * Layout facts at the current viewport: horizontal overflow and the
 * elements causing it, share of visible text below 12px, and fixed/sticky
 * elements with how much of the screen they cover.
 */
export const LAYOUT_CHECK = String.raw`(() => {
  const de = document.documentElement;
  const vw = de.clientWidth, vh = window.innerHeight;
  const sel = (el) => {
    const parts = [];
    for (let n = el, i = 0; n && n.nodeType === 1 && i < 3 && n !== de; n = n.parentElement, i++) {
      let p = n.tagName.toLowerCase();
      if (n.id) { parts.unshift(p + "#" + n.id); break; }
      const cls = (typeof n.className === "string" ? n.className : "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
      if (cls.length) p += "." + cls.join(".");
      parts.unshift(p);
    }
    return parts.join(" > ").slice(0, 160);
  };
  const all = Array.from(document.body ? document.body.querySelectorAll("*") : []).slice(0, 6000);
  const scrollWidth = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0);
  const overflowX = getComputedStyle(de).overflowX, bodyOverflowX = document.body ? getComputedStyle(document.body).overflowX : "";
  const clipped = overflowX === "hidden" || overflowX === "clip" || bodyOverflowX === "hidden" || bodyOverflowX === "clip";
  const overflow = !clipped && scrollWidth > vw + 2;
  const offenders = [];
  if (overflow) {
    for (const el of all) {
      if (offenders.length >= 6) break;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.right <= vw + 2) continue;
      const cs = getComputedStyle(el);
      if (cs.position === "fixed" || cs.visibility === "hidden") continue;
      const pr = el.parentElement ? el.parentElement.getBoundingClientRect() : null;
      if (pr && pr.right > vw + 2 && el.parentElement !== document.body) continue; // report the outermost cause
      offenders.push({ selector: sel(el), right: Math.round(r.right), width: Math.round(r.width) });
    }
  }
  const scale = (window.visualViewport && window.visualViewport.scale) || 1;
  let total = 0, small = 0; const smallSamples = [];
  const walker = document.createTreeWalker(document.body || de, NodeFilter.SHOW_TEXT);
  let node, count = 0;
  while ((node = walker.nextNode()) && count++ < 20000) {
    const t = node.textContent.trim();
    if (!t) continue;
    const el = node.parentElement;
    if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) continue;
    // Size as seen on screen: pages without a device-width viewport are zoomed out on phones.
    const fs = Math.round(parseFloat(cs.fontSize) * scale * 10) / 10;
    total += t.length;
    if (fs < 12) { small += t.length; if (smallSamples.length < 5) smallSamples.push({ selector: sel(el), fontSize: fs, text: t.slice(0, 60) }); }
  }
  const fixed = [];
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed" && cs.position !== "sticky") continue;
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    const w = Math.max(0, Math.min(vw, r.right) - Math.max(0, r.left));
    const h = Math.max(0, Math.min(vh, r.bottom) - Math.max(0, r.top));
    const coverage = (w * h) / (vw * vh);
    if (coverage < 0.04) continue;
    fixed.push({ selector: sel(el), position: cs.position, top: Math.round(r.top), height: Math.round(h), width: Math.round(w), coverage: Math.round(coverage * 100) / 100 });
    if (fixed.length >= 8) break;
  }
  return { vw, vh, scale, scrollWidth, overflow, offenders, text: { total, small, samples: smallSamples }, fixed };
})()`;
