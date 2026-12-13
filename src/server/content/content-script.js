/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Runs inside the rendered page (Playwright evaluate). Plain string — see
 * analysis/page-scripts.js for why. Reads only what the page shows: no text
 * is generated, summarised or guessed. Section *types* are SiteWorld's
 * classification of a block (hero, products, faq…) and are labelled as such.
 *
 * Output: { theme, sections: [{ type, title, selector, rect, items: [...] }], targets }
 * Item types: heading, text, list, quote, image, link, button, card, stat,
 * faq, form, video, table.
 */
export function contentScript({ targets = [], maxItems = 600 } = {}) {
  return String.raw`(() => {
  const TARGETS = ${JSON.stringify(targets)};
  const MAX_ITEMS = ${Number(maxItems)};
  const doc = document;
  const vis = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const txt = (el) => (el ? (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim() : "");
  const rectOf = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const sel = (el) => {
    if (!el || el === doc.body) return "body";
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && n !== doc.documentElement; n = n.parentElement) {
      if (n.id && /^[A-Za-z][\w-]*$/.test(n.id)) { parts.unshift("#" + n.id); break; }
      let p = n.tagName.toLowerCase();
      const parent = n.parentElement;
      if (parent) {
        const same = Array.from(parent.children).filter((c) => c.tagName === n.tagName);
        if (same.length > 1) p += ":nth-of-type(" + (same.indexOf(n) + 1) + ")";
      }
      parts.unshift(p);
      if (parts.length > 7) break;
    }
    return parts.join(" > ");
  };
  const abs = (u) => { try { return new URL(u, location.href).href; } catch (e) { return null; } };
  const colorOf = (c) => (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent" ? c : null);
  const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = colorOf(getComputedStyle(n).backgroundColor); if (c) return c; } return "rgb(255, 255, 255)"; };
  const bgImage = (el) => { const m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(el).backgroundImage || ""); return m ? abs(m[1]) : null; };
  const PRICE = /(?:[$€£¥₺]\s?\d[\d.,]*|(?:USD|EUR|GBP|TRY|TL)\s?\d[\d.,]*|\d[\d.,]*\s?(?:TL|USD|EUR|GBP|TRY|₺|€|\$))/;
  const STAT = /^[~≈+]?\s?\d[\d.,]*\s?(%|\+|k|K|M|B|x|×)?\+?$/;

  // ── Theme ──────────────────────────────────────────────────────────────
  const body = doc.body;
  const bcs = getComputedStyle(body);
  const h1 = doc.querySelector("h1");
  const button = Array.from(doc.querySelectorAll("button, a[class*=btn], a[class*=button], [role=button], input[type=submit]"))
    .find((b) => vis(b) && colorOf(getComputedStyle(b).backgroundColor));
  const link = Array.from(doc.querySelectorAll("main a[href], article a[href], a[href]")).find(vis);
  const counts = {};
  for (const el of Array.from(doc.querySelectorAll("a, button, header, nav, [class*=btn], h1, h2")).slice(0, 400)) {
    if (!vis(el)) continue;
    for (const c of [colorOf(getComputedStyle(el).backgroundColor), getComputedStyle(el).color]) {
      if (!c) continue;
      const m = /(\d+), (\d+), (\d+)/.exec(c); if (!m) continue;
      const [r, g, b] = [+m[1], +m[2], +m[3]];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (sat < 40) continue; // greys are not brand colours
      counts[c] = (counts[c] || 0) + 1;
    }
  }
  const logoEl = Array.from(doc.querySelectorAll("header img, [class*=logo] img, img[alt*=logo i], img[src*=logo i], a[href='/'] img")).find(vis);
  const theme = {
    background: bgOf(body),
    text: bcs.color,
    fontFamily: bcs.fontFamily,
    fontSize: parseFloat(bcs.fontSize) || 16,
    headingFont: h1 ? getComputedStyle(h1).fontFamily : bcs.fontFamily,
    headingWeight: h1 ? getComputedStyle(h1).fontWeight : "700",
    link: link ? getComputedStyle(link).color : null,
    button: button ? { background: getComputedStyle(button).backgroundColor, color: getComputedStyle(button).color, radius: parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0 } : null,
    brandColors: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => c),
    themeColor: (doc.querySelector("meta[name=theme-color]") || {}).content || null,
    logo: logoEl ? { src: abs(logoEl.currentSrc || logoEl.src), alt: logoEl.alt || "" } : null,
  };

  // ── Sections ───────────────────────────────────────────────────────────
  const header = Array.from(doc.querySelectorAll("header, [role=banner]")).find((e) => vis(e) && !e.closest("main, article"));
  const footer = Array.from(doc.querySelectorAll("footer, [role=contentinfo]")).reverse().find((e) => vis(e) && !e.closest("main, article"));
  const main = doc.querySelector("main, [role=main]") || body;
  const significant = (el) => vis(el) && el !== header && el !== footer && !(header && header.contains(el)) && !(footer && footer.contains(el)) && el.getBoundingClientRect().height >= 40 && txt(el).length + el.querySelectorAll("img, video, iframe, form").length > 0;
  // Unwrap single-child wrappers until a level with several real blocks.
  let level = main;
  for (let depth = 0; depth < 8; depth++) {
    const kids = Array.from(level.children).filter(significant);
    if (kids.length === 1 && !/^(SECTION|ARTICLE)$/.test(kids[0].tagName)) level = kids[0];
    else break;
  }
  let blocks = Array.from(level.children).filter(significant);
  if (blocks.length === 0 && significant(level)) blocks = [level];
  // Side-by-side columns (main content + sidebar) are separate blocks.
  const columns = (b) => {
    const kids = Array.from(b.children).filter(significant);
    if (kids.length < 2 || kids.length > 4) return null;
    const rs = kids.map((k) => k.getBoundingClientRect());
    const sideBySide = rs.every((r) => Math.abs(r.top - rs[0].top) < 60) && rs.every((r, i) => i === 0 || r.left >= rs[i - 1].right - 4);
    return sideBySide && rs.every((r) => r.height > 120) ? kids : null;
  };
  blocks = blocks.flatMap((b) => columns(b) || [b]);
  // A single long article/section: split it at its H2s.
  const splitByH2 = (root) => {
    const h2s = Array.from(root.querySelectorAll("h2")).filter(vis);
    if (h2s.length < 2) return null;
    return [{ el: root, from: null, to: h2s[0] }, ...h2s.map((h, i) => ({ el: root, from: h, to: h2s[i + 1] || null }))];
  };
  let segs = blocks.map((el) => ({ el, from: null, to: null }));
  if (segs.length === 1) segs = splitByH2(segs[0].el) || segs;

  const inRange = (node, seg) => {
    if (!seg.from && !seg.to) return true;
    const after = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (seg.from && seg.from !== node && !after(seg.from, node) && !seg.from.contains(node)) return false;
    if (seg.to && (seg.to === node || after(seg.to, node) || seg.to.contains(node))) return false;
    return true;
  };

  let itemBudget = MAX_ITEMS;
  const seen = new WeakSet();
  const itemEls = [];

  // Repeated sibling groups (cards): a container with ≥3 children of the same shape.
  const cardContainers = (root) => {
    const out = [];
    // The block itself can be the container (a column of cards).
    for (const c of [root, ...Array.from(root.querySelectorAll("ul, ol, div, section")).slice(0, 1500)]) {
      const kids = Array.from(c.children).filter(vis);
      if (kids.length < 3 || kids.length > 60) continue;
      const cls = (k) => (typeof k.className === "string" ? k.className.trim().split(/\s+/)[0] : "") || "";
      const shape = (k) => k.tagName + "." + cls(k) + ":" + (k.querySelector("img, svg, picture") ? "i" : "") + (k.querySelector("h2, h3, h4, h5, strong, b") ? "h" : "") + (k.querySelector("a[href]") ? "a" : "");
      const shapes = kids.map(shape);
      const main = shapes.slice().sort((a, b) => shapes.filter((x) => x === b).length - shapes.filter((x) => x === a).length)[0];
      const same = kids.filter((k) => shape(k) === main);
      // Cards: repeated blocks with an image or heading — or, without either, a shared class and real text (quote boxes, list entries).
      const rich = /[ih]/.test(main.split(":")[1] || "") || (Boolean(same[0] && cls(same[0])) && same.every((k) => txt(k).length >= 30));
      if (same.length >= 3 && rich && same.every((k) => txt(k).length < 900)) out.push({ container: c, cards: same });
    }
    // Outermost containers only.
    return out.filter((o) => !out.some((p) => p !== o && p.cards.some((card) => card.contains(o.container))));
  };

  const imageItem = (img) => {
    const src = abs(img.currentSrc || img.src || img.getAttribute("data-src") || "");
    if (!src || /^data:image\/(gif|svg)/.test(src)) return null;
    const r = img.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) return null;
    const fig = img.closest("figure");
    return { type: "image", src, alt: img.getAttribute("alt"), width: img.naturalWidth || Math.round(r.width), height: img.naturalHeight || Math.round(r.height), caption: fig ? txt(fig.querySelector("figcaption")) || null : null };
  };
  const linkItem = (a, kind) => {
    const href = abs(a.getAttribute("href") || "");
    const t = txt(a) || a.getAttribute("aria-label") || (a.querySelector("img") || {}).alt || "";
    if (!href || !t || /^javascript:/i.test(href)) return null;
    return { type: kind, text: t.slice(0, 160), href };
  };
  const isButtonLike = (a) => a.matches("[role=button], [class*=btn], [class*=button], [class*=cta]") || (colorOf(getComputedStyle(a).backgroundColor) && parseFloat(getComputedStyle(a).paddingLeft) >= 8);

  const cardItem = (k) => {
    const title = txt(k.querySelector("h2, h3, h4, h5, strong, b")) || null;
    const img = k.querySelector("img");
    const image = img ? imageItem(img) : null;
    const a = k.querySelector("a[href]");
    const all = txt(k);
    const price = (all.match(PRICE) || [null])[0];
    const paras = Array.from(k.querySelectorAll("p")).map(txt).filter(Boolean);
    const text = (paras.join(" ") || all.replace(title || "", "").replace(price || "", "")).trim().slice(0, 600) || null;
    const actions = Array.from(k.querySelectorAll("a[href], button")).map((b) => (b.tagName === "BUTTON" ? { text: txt(b).slice(0, 60) } : linkItem(b, "link"))).filter((x) => x && x.text).slice(0, 3);
    return { type: "card", title, text, image, price, href: a ? abs(a.getAttribute("href")) : null, actions, product: !!price || /add to (cart|bag|basket)|sepete ekle/i.test(all) };
  };

  const formItem = (f) => {
    const fields = Array.from(f.querySelectorAll("input, select, textarea")).filter((i) => i.type !== "hidden" && i.type !== "submit" && i.type !== "button").slice(0, 30).map((i) => {
      const id = i.id && doc.querySelector("label[for='" + CSS.escape(i.id) + "']");
      const label = txt(id) || txt(i.closest("label")) || i.getAttribute("aria-label") || i.getAttribute("placeholder") || i.name || "";
      return { label: label.slice(0, 120), type: i.tagName === "SELECT" ? "select" : i.tagName === "TEXTAREA" ? "textarea" : (i.type || "text"), name: i.name || null, required: i.required, placeholder: i.getAttribute("placeholder"), pattern: i.getAttribute("pattern"), minLength: i.minLength > 0 ? i.minLength : null, maxLength: i.maxLength > 0 ? i.maxLength : null, options: i.tagName === "SELECT" ? Array.from(i.options).slice(0, 20).map((o) => o.text.trim()) : null };
    });
    const submit = f.querySelector("button[type=submit], input[type=submit], button:not([type])");
    let action = null; try { action = new URL(f.getAttribute("action") || location.href, location.href).host; } catch (e) {}
    return { type: "form", fields, submitLabel: submit ? (txt(submit) || submit.value || null) : null, method: (f.getAttribute("method") || "get").toLowerCase(), actionHost: action };
  };

  const collect = (seg) => {
    const root = seg.el;
    const items = [];
    const push = (el, item) => {
      if (!item || itemBudget <= 0) return;
      itemBudget--;
      item.selector = sel(el);
      item.y = rectOf(el).y;
      items.push(item);
      itemEls.push({ el, item });
    };
    // Background image of the block (hero banners).
    const bg = bgImage(root);
    if (bg && !seg.from) push(root, { type: "image", src: bg, alt: null, role: "background", width: null, height: null, caption: null });
    const cards = cardContainers(root).filter((g) => inRange(g.container, seg));
    const inCard = (n) => cards.some((g) => g.cards.some((c) => c.contains(n)));
    for (const g of cards) for (const c of g.cards) { seen.add(c); push(c, cardItem(c)); }

    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    for (let n = walker.currentNode; n; n = walker.nextNode()) {
      if (itemBudget <= 0) break;
      if (n === root || seen.has(n) || !inRange(n, seg) || inCard(n)) continue;
      const tag = n.tagName;
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|HEAD)$/.test(tag)) continue;
      if (!vis(n)) continue;
      const mark = () => { seen.add(n); for (const d of n.querySelectorAll("*")) seen.add(d); };
      if (/^H[1-6]$/.test(tag)) { const t = txt(n); if (t) push(n, { type: "heading", level: +tag[1], text: t.slice(0, 300) }); mark(); continue; }
      if (tag === "FORM") { push(n, formItem(n)); mark(); continue; }
      if (tag === "DETAILS") {
        // A closed <details> hides its answer from innerText; read the DOM text instead.
        const s = n.querySelector("summary");
        const answer = Array.from(n.childNodes).filter((c) => c !== s).map((c) => (c.textContent || "")).join(" ").replace(/\s+/g, " ").trim();
        push(n, { type: "faq", question: txt(s).slice(0, 300), answer: answer.slice(0, 3000) }); mark(); continue;
      }
      if (tag === "DT" && n.nextElementSibling && n.nextElementSibling.tagName === "DD") { push(n, { type: "faq", question: txt(n).slice(0, 300), answer: txt(n.nextElementSibling).slice(0, 3000) }); seen.add(n.nextElementSibling); mark(); continue; }
      if (tag === "VIDEO") { push(n, { type: "video", src: abs(n.currentSrc || n.getAttribute("src") || (n.querySelector("source") || {}).src || ""), poster: abs(n.getAttribute("poster") || ""), title: n.getAttribute("title") || n.getAttribute("aria-label") || null, provider: "html5" }); mark(); continue; }
      if (tag === "IFRAME") { const src = abs(n.getAttribute("src") || ""); if (src && /youtube|youtu\.be|vimeo|wistia|loom/.test(src)) push(n, { type: "video", src, poster: null, title: n.getAttribute("title"), provider: new URL(src).hostname }); mark(); continue; }
      if (tag === "TABLE") { const rows = Array.from(n.rows).slice(0, 12).map((r) => Array.from(r.cells).slice(0, 8).map((c) => txt(c).slice(0, 120))); push(n, { type: "table", headers: rows[0] || [], rows: rows.slice(1) }); mark(); continue; }
      if (tag === "UL" || tag === "OL") { const lis = Array.from(n.children).filter((c) => c.tagName === "LI" && vis(c)); const texts = lis.map(txt).filter(Boolean); if (texts.length && !n.closest("nav")) { push(n, { type: "list", ordered: tag === "OL", items: texts.slice(0, 40).map((t) => t.slice(0, 400)) }); mark(); continue; } }
      if (tag === "BLOCKQUOTE" || (tag === "FIGURE" && n.querySelector("blockquote"))) { const cite = n.querySelector("cite, figcaption, footer"); push(n, { type: "quote", text: txt(n.querySelector("p") || n).slice(0, 2000), author: cite ? txt(cite).slice(0, 160) : null }); mark(); continue; }
      if (tag === "IMG") { push(n, imageItem(n)); continue; }
      if (tag === "A" || tag === "BUTTON") {
        if (tag === "BUTTON") push(n, { type: "button", text: txt(n).slice(0, 120) || n.getAttribute("aria-label"), href: null });
        else { const it = linkItem(n, isButtonLike(n) ? "button" : "link"); if (it) push(n, it); }
        mark(); continue;
      }
      if (tag === "P" || (tag === "DIV" && !n.querySelector("p, div, ul, ol, h1, h2, h3, h4, table, img") && txt(n).length > 40)) {
        const t = txt(n);
        if (t) {
          if (STAT.test(t.split(" ")[0]) && t.length < 60) push(n, { type: "stat", value: t.split(" ")[0], label: t.slice(t.split(" ")[0].length).trim() || null });
          else push(n, { type: "text", text: t.slice(0, 4000) });
          for (const a of n.querySelectorAll("a[href]")) { const it = linkItem(a, "link"); if (it && itemBudget > 0) push(a, it); seen.add(a); }
        }
        mark(); continue;
      }
    }
    // Number-led short blocks next to each other are statistics.
    items.sort((a, b) => a.y - b.y);
    return items;
  };

  const classify = (items, el, index) => {
    const n = (t) => items.filter((i) => i.type === t).length;
    const cls = ((el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) + " " + el.id).toLowerCase();
    const cards = items.filter((i) => i.type === "card");
    if (/faq|accordion|questions/.test(cls) || n("faq") >= 2) return "faq";
    if (n("form")) return /contact|iletişim/.test(cls + txt(el).slice(0, 200).toLowerCase()) || doc.querySelector("a[href^='tel:'], a[href^='mailto:']") && el.querySelector("a[href^='tel:'], a[href^='mailto:'], address") ? "contact" : "form";
    if (el.querySelector("a[href^='tel:'], a[href^='mailto:'], address") && txt(el).length < 1500) return "contact";
    if (/pricing|plans|fiyat/.test(cls) || (cards.length >= 2 && cards.filter((c) => c.price).length >= 2 && cards.some((c) => /month|year|ay|yıl|\/mo/i.test((c.text || "") + (c.price || ""))))) return "pricing";
    if (cards.length >= 3 && cards.filter((c) => c.product).length >= 2) return "products";
    const cardCls = cards.length ? (el.querySelector("[class]") && Array.from(el.querySelectorAll("[class]")).slice(0, 60).map((x) => String(x.className)).join(" ").toLowerCase()) : "";
    if (/testimonial|review|yorum/.test(cls) || n("quote") >= 2 || (cards.length >= 3 && /\bquote\b|testimonial|review/.test(cardCls))) return "testimonials";
    if (n("stat") >= 2) return "stats";
    if (n("video")) return "video";
    if (cards.length >= 3) return "cards";
    const imgs = n("image");
    const words = items.filter((i) => i.type === "text").reduce((s, i) => s + i.text.split(" ").length, 0);
    if (index === 0 && (items.some((i) => i.type === "heading" && i.level === 1) || items.some((i) => i.role === "background"))) return "hero";
    if (imgs >= 4 && words < 80) return /logo|partner|client|brand/.test(cls) ? "logos" : "gallery";
    if (n("table")) return "table";
    if (words < 60 && (n("button") >= 1) && items.length <= 6) return "cta";
    if (words > 250) return "article";
    return "content";
  };

  const sections = [];
  if (header) {
    const items = [];
    const logo = theme.logo ? { type: "image", src: theme.logo.src, alt: theme.logo.alt, role: "logo", width: null, height: null, caption: null, selector: sel(logoEl), y: 0 } : null;
    if (logo) items.push(logo);
    for (const a of Array.from(header.querySelectorAll("a[href], button")).filter(vis).slice(0, 40)) {
      const it = a.tagName === "BUTTON" ? { type: "button", text: txt(a).slice(0, 80) || a.getAttribute("aria-label"), href: null } : linkItem(a, isButtonLike(a) ? "button" : "link");
      if (it && it.text) { it.selector = sel(a); it.y = rectOf(a).y; items.push(it); itemEls.push({ el: a, item: it }); }
    }
    if (logoEl) itemEls.push({ el: logoEl, item: logo });
    sections.push({ type: "navigation", title: null, selector: sel(header), rect: rectOf(header), items, el: header });
  }
  segs.forEach((seg, i) => {
    const items = collect(seg);
    if (items.length === 0) return;
    const first = items.find((it) => it.type === "heading");
    const el = seg.from || seg.el;
    sections.push({ type: classify(items, seg.el, i), title: first ? first.text : (seg.el.getAttribute("aria-label") || null), selector: sel(el), rect: rectOf(el), items, el: seg.el });
  });
  if (footer) {
    const items = [];
    for (const a of Array.from(footer.querySelectorAll("a[href]")).filter(vis).slice(0, 80)) { const it = linkItem(a, "link"); if (it) { it.selector = sel(a); it.y = rectOf(a).y; items.push(it); itemEls.push({ el: a, item: it }); } }
    const t = Array.from(footer.querySelectorAll("p, small, address")).map(txt).filter(Boolean).slice(0, 6);
    for (const s of t) items.push({ type: "text", text: s.slice(0, 600), selector: sel(footer), y: rectOf(footer).y });
    sections.push({ type: "footer", title: null, selector: sel(footer), rect: rectOf(footer), items, el: footer });
  }

  // ── Map analysis selectors to items ─────────────────────────────────────
  const located = [];
  for (const t of TARGETS) {
    let el = null;
    try { el = doc.querySelector(t.selector); } catch (e) {}
    if (!el) { located.push({ id: t.id, section: null, item: null }); continue; }
    let best = null;
    for (let si = 0; si < sections.length; si++) {
      const s = sections[si];
      s.items.forEach((it, ii) => {
        const entry = itemEls.find((x) => x.item === it);
        if (entry && (entry.el === el || entry.el.contains(el)) && (!best || best.depth < depthOf(entry.el))) best = { si, ii, depth: depthOf(entry.el) };
      });
      if (!best && s.el && s.el.contains(el)) best = { si, ii: null, depth: 0 };
    }
    located.push({ id: t.id, section: best ? best.si : null, item: best ? best.ii : null });
  }
  function depthOf(e) { let d = 0; for (let n = e; n; n = n.parentElement) d++; return d; }

  return {
    title: doc.title,
    lang: doc.documentElement.lang || null,
    url: location.href,
    pageHeight: doc.documentElement.scrollHeight,
    theme,
    sections: sections.map(({ el, ...s }) => s),
    located,
    truncated: itemBudget <= 0,
  };
})()`;
}
