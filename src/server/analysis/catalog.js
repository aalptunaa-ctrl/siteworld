/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Every deterministic rule the analyzers can report: category, default
 * severity, what it means and how to fix it. Findings reference rules by id;
 * the UI uses this catalog to explain findings and scores.
 */
export const RULES = {
  // ── Technical ───────────────────────────────────────────────────────────
  "http-client-error": {
    category: "technical",
    severity: "critical",
    title: "Page returns a 4xx error",
    description: "The URL responds with a client error, so visitors and search engines can't use it.",
    recommendation:
      "Restore the page, or redirect (301) the URL to its replacement and update links that point here.",
  },
  "http-server-error": {
    category: "technical",
    severity: "critical",
    title: "Page returns a 5xx error",
    description: "The server failed to produce the page.",
    recommendation: "Check server logs for this URL; fix the error or the upstream dependency causing it.",
  },
  "fetch-failed": {
    category: "technical",
    severity: "serious",
    title: "Page could not be fetched",
    description: "The request failed (timeout, connection or TLS error) before any response.",
    recommendation: "Check that the server answers this URL reliably and within a few seconds.",
  },
  "broken-internal-link": {
    category: "technical",
    severity: "serious",
    title: "Links to broken pages",
    description: "This page links to internal URLs that return an error or can't be fetched.",
    recommendation: "Update or remove these links, or restore the target pages.",
  },
  "link-to-redirect": {
    category: "technical",
    severity: "minor",
    title: "Links to redirecting URLs",
    description:
      "Internal links point at URLs that redirect, adding a round-trip for every visitor and crawler.",
    recommendation: "Point the links straight at the final URL.",
  },
  "redirect-chain": {
    category: "technical",
    severity: "moderate",
    title: "Redirect chain",
    description: "Reaching this page takes more than one redirect.",
    recommendation: "Redirect the first URL directly to the final destination.",
  },
  "slow-response": {
    category: "technical",
    severity: "moderate",
    title: "Slow server response",
    description: "Time to first byte was high when the crawler fetched this page.",
    recommendation:
      "Cache rendered pages, reduce server work per request, or serve from a CDN closer to visitors.",
  },
  "large-html": {
    category: "technical",
    severity: "moderate",
    title: "Very large HTML document",
    description: "The HTML alone is large, which slows parsing and every visit.",
    recommendation:
      "Remove inlined data and markup that isn't needed for the first view; paginate or lazy-load long lists.",
  },
  "large-dom": {
    category: "technical",
    severity: "moderate",
    title: "Excessive DOM size",
    description: "The page has a very large number of elements, which slows rendering and interaction.",
    recommendation:
      "Simplify markup, virtualize long lists and remove hidden duplicates (e.g. separate mobile and desktop menus).",
  },
  "no-compression": {
    category: "technical",
    severity: "moderate",
    title: "HTML served without compression",
    description: "The server sent the HTML uncompressed although the crawler accepted gzip and Brotli.",
    recommendation: "Enable Brotli or gzip compression for text responses on the server or CDN.",
  },
  "missing-doctype": {
    category: "technical",
    severity: "minor",
    title: "Missing <!doctype html>",
    description: "Without a doctype, browsers render in quirks mode.",
    recommendation: "Start the document with <!doctype html>.",
  },
  "missing-charset": {
    category: "technical",
    severity: "minor",
    title: "No character encoding declared",
    description: "Neither the HTML nor the Content-Type header declares a charset.",
    recommendation: 'Add <meta charset="utf-8"> as the first element in <head>.',
  },
  "missing-viewport": {
    category: "mobile",
    severity: "serious",
    title: "No mobile viewport",
    description: "Without a viewport meta tag, phones render the page as a zoomed-out desktop page.",
    recommendation: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.',
  },
  "mixed-content": {
    category: "security",
    severity: "serious",
    title: "Mixed content",
    description: "This HTTPS page loads resources over plain HTTP; browsers block or warn about them.",
    recommendation: "Load every resource over HTTPS.",
  },
  "meta-refresh": {
    category: "technical",
    severity: "minor",
    title: "Meta refresh",
    description:
      'The page redirects or reloads with <meta http-equiv="refresh">, which is slow and confusing for assistive technology.',
    recommendation: "Use a server-side 301 redirect instead.",
  },
  "needs-javascript": {
    category: "technical",
    severity: "moderate",
    title: "Content depends on JavaScript",
    description:
      "The HTML the server sends is nearly empty; content only appears after JavaScript runs. Some crawlers and slow devices see an empty page.",
    recommendation: "Render the main content on the server (SSR or static generation).",
  },
  "truncated-response": {
    category: "technical",
    severity: "minor",
    title: "Response larger than the scan limit",
    description: "The crawler stopped reading this response at its size limit, so analysis is partial.",
    recommendation: "Reduce the page size; very large documents are slow for visitors too.",
  },
  "duplicate-content": {
    category: "technical",
    severity: "moderate",
    title: "Duplicate content",
    description: "Other URLs serve the same text as this page.",
    recommendation: "Keep one URL and redirect the others, or set a canonical URL on the duplicates.",
  },
  "orphan-page": {
    category: "technical",
    severity: "moderate",
    title: "Orphan page",
    description: "No crawled page links here; it was found only through the sitemap.",
    recommendation: "Link to it from a relevant page, or remove it from the sitemap if it's obsolete.",
  },
  "deep-page": {
    category: "technical",
    severity: "minor",
    title: "Deep in the site",
    description: "This page is many clicks away from the homepage.",
    recommendation: "Link it from a hub or category page closer to the homepage.",
  },
  "url-hygiene": {
    category: "technical",
    severity: "minor",
    title: "Hard-to-read URL",
    description:
      "The URL is very long, uses uppercase letters or underscores, or carries several query parameters.",
    recommendation: "Use short, lowercase, hyphenated paths for pages people should find and share.",
  },
  "robots-txt-missing": {
    category: "technical",
    severity: "minor",
    title: "No robots.txt",
    description:
      "The site has no robots.txt file. Crawlers may still crawl everything, but there's no place to point them at the sitemap.",
    recommendation: "Add /robots.txt with at least a Sitemap: line.",
  },
  "robots-txt-unreachable": {
    category: "technical",
    severity: "serious",
    title: "robots.txt unreachable",
    description:
      "robots.txt returned a server error or timed out. Search engines treat this as 'crawl nothing' until it recovers.",
    recommendation: "Make /robots.txt respond with 200 (or 404 if you don't need one).",
  },
  "sitemap-missing": {
    category: "technical",
    severity: "minor",
    title: "No XML sitemap",
    description: "No sitemap was listed in robots.txt or found at /sitemap.xml.",
    recommendation: "Publish an XML sitemap and reference it from robots.txt.",
  },
  "sitemap-error-urls": {
    category: "technical",
    severity: "serious",
    title: "Sitemap lists broken URLs",
    description: "URLs in the sitemap return errors or redirect.",
    recommendation: "List only final, working (200) URLs in the sitemap.",
  },
  "not-in-sitemap": {
    category: "technical",
    severity: "minor",
    title: "Indexable pages missing from the sitemap",
    description: "Crawled pages that can be indexed aren't listed in the sitemap.",
    recommendation: "Generate the sitemap from the full list of public pages.",
  },

  // ── SEO ─────────────────────────────────────────────────────────────────
  "title-missing": {
    category: "seo",
    severity: "serious",
    title: "Missing page title",
    description: "The page has no <title>, which search results, tabs and bookmarks rely on.",
    recommendation: "Write a unique, descriptive title of roughly 30–60 characters.",
  },
  "title-length": {
    category: "seo",
    severity: "minor",
    title: "Title length outside 15–60 characters",
    description: "Very short titles say little; long ones get cut off in search results.",
    recommendation: "Aim for about 30–60 characters with the main topic first.",
  },
  "title-duplicate": {
    category: "seo",
    severity: "moderate",
    title: "Duplicate title",
    description: "Other pages use exactly the same title, so search results and tabs can't tell them apart.",
    recommendation: "Give each page a title that describes what is unique about it.",
  },
  "description-missing": {
    category: "seo",
    severity: "moderate",
    title: "Missing meta description",
    description: "Without a description, search engines pick arbitrary text for the snippet.",
    recommendation: "Write a 70–160 character summary that would make someone click.",
  },
  "description-length": {
    category: "seo",
    severity: "minor",
    title: "Description length outside 70–160 characters",
    description: "Short descriptions waste the snippet; long ones get truncated.",
    recommendation: "Aim for 70–160 characters.",
  },
  "description-duplicate": {
    category: "seo",
    severity: "moderate",
    title: "Duplicate meta description",
    description: "Several pages share the same description.",
    recommendation: "Write a description specific to each page.",
  },
  "h1-missing": {
    category: "seo",
    severity: "moderate",
    title: "No H1 heading",
    description: "The page has no top-level heading stating its topic.",
    recommendation: "Add one H1 that matches the page's main topic.",
  },
  "h1-multiple": {
    category: "seo",
    severity: "minor",
    title: "Several H1 headings",
    description: "More than one H1 blurs what the page is mainly about.",
    recommendation: "Keep one H1; use H2 for sections.",
  },
  "heading-skip": {
    category: "seo",
    severity: "minor",
    title: "Skipped heading levels",
    description:
      "Headings jump levels (e.g. H2 to H4), which breaks the outline for readers and screen readers.",
    recommendation: "Use heading levels in order without skipping.",
    wcag: ["1.3.1"],
  },
  "canonical-missing": {
    category: "seo",
    severity: "minor",
    title: "No canonical URL",
    description:
      "The page doesn't declare its preferred URL, so variants (parameters, trailing slashes) may compete.",
    recommendation: 'Add <link rel="canonical"> pointing at the page\'s own clean URL.',
  },
  "canonical-elsewhere": {
    category: "seo",
    severity: "moderate",
    title: "Canonical points to another URL",
    description:
      "This page tells search engines that a different URL is the preferred version, so this one is unlikely to be indexed.",
    recommendation: "If this page should rank, make its canonical self-referencing.",
  },
  "canonical-broken": {
    category: "seo",
    severity: "serious",
    title: "Canonical target is broken or redirects",
    description: "The canonical URL returns an error or redirects, which search engines may ignore.",
    recommendation: "Point the canonical at a final 200 URL.",
  },
  noindex: {
    category: "seo",
    severity: "moderate",
    title: "Excluded from search (noindex)",
    description: "A robots meta tag or X-Robots-Tag header asks search engines not to index this page.",
    recommendation: "Remove noindex if the page should appear in search; otherwise this is intentional.",
  },
  "noindex-in-sitemap": {
    category: "seo",
    severity: "serious",
    title: "noindex page listed in the sitemap",
    description:
      "The sitemap asks search engines to index a page that itself says noindex — conflicting signals.",
    recommendation: "Remove noindex pages from the sitemap, or remove the noindex.",
  },
  "lang-missing": {
    category: "seo",
    severity: "serious",
    title: "Document language not set",
    description: "<html> has no lang attribute; screen readers and search engines must guess the language.",
    recommendation: 'Set <html lang="…"> to the page\'s language (e.g. en, tr).',
    wcag: ["3.1.1"],
  },
  "thin-content": {
    category: "seo",
    severity: "moderate",
    title: "Thin content",
    description: "The page has very little text in its main content.",
    recommendation: "Expand the page with genuinely useful information, or merge it into a related page.",
  },
  "image-alt-missing": {
    category: "seo",
    severity: "serious",
    title: "Images without alt text",
    description:
      "Images lack alt attributes; search engines and screen-reader users get no text alternative.",
    recommendation: 'Describe informative images in alt; give decorative images alt="".',
    wcag: ["1.1.1"],
  },
  "open-graph-missing": {
    category: "seo",
    severity: "minor",
    title: "Missing Open Graph tags",
    description:
      "Without og:title / og:image, shared links render as plain URLs on social platforms and chat apps.",
    recommendation: "Add og:title, og:description, og:image and og:url.",
  },
  "twitter-card-missing": {
    category: "seo",
    severity: "minor",
    title: "No Twitter/X card",
    description: "No twitter:card meta tag, so links shared on X don't show a preview card.",
    recommendation:
      'Add <meta name="twitter:card" content="summary_large_image"> (it reuses Open Graph tags).',
  },
  "structured-data-missing": {
    category: "seo",
    severity: "minor",
    title: "No structured data",
    description:
      "The page has no JSON-LD or microdata describing its content (organization, product, article, breadcrumbs).",
    recommendation: "Add schema.org JSON-LD for the page type.",
  },
  "generic-anchor-text": {
    category: "seo",
    severity: "minor",
    title: "Generic link text",
    description: "Links like “click here” or “read more” don't say where they go.",
    recommendation: "Use link text that names the destination.",
    wcag: ["2.4.4"],
  },
  // ── Performance (lab) ───────────────────────────────────────────────────
  "lcp-slow": {
    category: "performance",
    severity: "serious",
    title: "Slow Largest Contentful Paint",
    description: "The main content took long to appear in the lab run.",
    recommendation:
      "Serve the hero image/text early: preload it, compress and size images, cut render-blocking CSS/JS, speed up the server response.",
  },
  "fcp-slow": {
    category: "performance",
    severity: "moderate",
    title: "Slow First Contentful Paint",
    description: "The first text or image took long to paint in the lab run.",
    recommendation: "Reduce render-blocking resources and server response time; inline critical CSS.",
  },
  "cls-high": {
    category: "performance",
    severity: "serious",
    title: "Layout shifts (CLS)",
    description: "Content moved while the page loaded, which makes people tap the wrong thing.",
    recommendation:
      "Reserve space for images, ads and embeds (width/height or aspect-ratio); avoid inserting content above existing content.",
  },
  "tbt-high": {
    category: "performance",
    severity: "serious",
    title: "Main thread blocked (TBT)",
    description: "Long JavaScript tasks blocked the page from responding to input during load.",
    recommendation: "Split and defer JavaScript, remove unused code and heavy third-party scripts.",
  },
  "render-blocking-resources": {
    category: "performance",
    severity: "moderate",
    title: "Render-blocking resources",
    description: "Stylesheets or scripts had to load before anything could paint.",
    recommendation:
      "Defer non-critical scripts (defer/async), inline critical CSS and load the rest asynchronously.",
  },
  "large-images": {
    category: "performance",
    severity: "moderate",
    title: "Large images",
    description: "Images over 150 KB were downloaded.",
    recommendation:
      "Resize to the displayed size, compress, and serve WebP or AVIF with <picture> or srcset.",
  },
  "uncompressed-resources": {
    category: "performance",
    severity: "moderate",
    title: "Text resources possibly uncompressed",
    description:
      "Scripts or stylesheets were transferred at the same size they decode to, which usually means no compression.",
    recommendation: "Enable Brotli/gzip for JS and CSS.",
  },
  "heavy-page": {
    category: "performance",
    severity: "moderate",
    title: "Heavy page",
    description: "The page downloaded a lot of data in the lab run.",
    recommendation: "Audit the largest resources; remove unused libraries, fonts and oversized media.",
  },
  "third-party-heavy": {
    category: "performance",
    severity: "minor",
    title: "Many third-party requests",
    description: "Much of the page's traffic goes to other domains (analytics, ads, widgets).",
    recommendation: "Remove scripts you don't use; load the rest after the page is interactive.",
  },
  "images-without-dimensions": {
    category: "performance",
    severity: "minor",
    title: "Images without width and height",
    description: "Images without dimensions make the layout jump when they load.",
    recommendation: "Set width and height attributes (or CSS aspect-ratio) on every image.",
  },

  // ── Security (passive: headers, cookies, TLS certificate, page markup) ──
  "https-missing": {
    category: "security",
    severity: "critical",
    title: "Page served over plain HTTP",
    description: "The page is not encrypted; anyone on the network can read or change it.",
    recommendation: "Serve the whole site over HTTPS and redirect every http:// URL to https://.",
  },
  "http-no-redirect": {
    category: "security",
    severity: "serious",
    title: "http:// doesn't redirect to https://",
    description: "The unencrypted address of the homepage still serves content instead of redirecting.",
    recommendation: "Add a permanent (301) redirect from http:// to https:// for every URL.",
  },
  "hsts-missing": {
    category: "security",
    severity: "moderate",
    title: "No HSTS header",
    description:
      "Without Strict-Transport-Security, a visitor's first request can be downgraded to HTTP by an attacker on the network.",
    recommendation: "Send Strict-Transport-Security: max-age=31536000; includeSubDomains on HTTPS responses.",
  },
  "hsts-weak": {
    category: "security",
    severity: "minor",
    title: "Short HSTS max-age",
    description: "HSTS is set, but for less than 180 days.",
    recommendation: "Use max-age of at least 15552000 (180 days); one year is common.",
  },
  "csp-missing": {
    category: "security",
    severity: "moderate",
    title: "No Content Security Policy",
    description:
      "A CSP limits where scripts can load from, which contains the damage of cross-site scripting (XSS).",
    recommendation:
      "Add a Content-Security-Policy header; start with Content-Security-Policy-Report-Only to find what breaks.",
  },
  "csp-unsafe": {
    category: "security",
    severity: "minor",
    title: "CSP allows unsafe scripts",
    description:
      "The policy allows 'unsafe-inline' or 'unsafe-eval' scripts, which weakens its XSS protection.",
    recommendation: "Replace 'unsafe-inline' with nonces or hashes and remove 'unsafe-eval'.",
  },
  "clickjacking-unprotected": {
    category: "security",
    severity: "moderate",
    title: "Page can be framed by other sites",
    description:
      "Neither X-Frame-Options nor CSP frame-ancestors is set, so another site can embed this page and trick clicks (clickjacking).",
    recommendation: "Send Content-Security-Policy: frame-ancestors 'self' (or X-Frame-Options: SAMEORIGIN).",
  },
  "nosniff-missing": {
    category: "security",
    severity: "minor",
    title: "No X-Content-Type-Options header",
    description: "Browsers may guess (sniff) content types, which can turn uploads into executable content.",
    recommendation: "Send X-Content-Type-Options: nosniff.",
  },
  "referrer-policy-missing": {
    category: "security",
    severity: "minor",
    title: "No Referrer-Policy header",
    description: "Without a policy, full URLs (with any tokens in them) may be sent to other sites.",
    recommendation: "Send Referrer-Policy: strict-origin-when-cross-origin.",
  },
  "version-disclosure": {
    category: "security",
    severity: "minor",
    title: "Server software version disclosed",
    description:
      "Response headers reveal exact software versions, which helps attackers find known exploits.",
    recommendation: "Remove version numbers from Server and X-Powered-By headers.",
  },
  "cookie-flags": {
    category: "security",
    severity: "moderate",
    title: "Cookies without security attributes",
    description:
      "Cookies are set without Secure, HttpOnly or SameSite. Missing Secure lets them travel over HTTP; missing HttpOnly exposes them to scripts.",
    recommendation:
      "Set Secure and SameSite=Lax (or Strict) on every cookie, and HttpOnly on cookies scripts don't need.",
  },
  "insecure-form": {
    category: "security",
    severity: "serious",
    title: "Form submits over HTTP",
    description: "A form on an HTTPS page sends its data to an http:// address, unencrypted.",
    recommendation: "Point the form action at an https:// URL.",
  },
  "password-over-http": {
    category: "security",
    severity: "critical",
    title: "Password field on an unencrypted page",
    description: "Passwords typed here travel in plain text.",
    recommendation: "Serve this page and its form target over HTTPS only.",
  },
  "vulnerable-library": {
    category: "security",
    severity: "serious",
    title: "JavaScript library with known vulnerabilities",
    description:
      "The page loads a library version with publicly documented vulnerabilities or no longer supported. The version is read from the file URL.",
    recommendation: "Upgrade to a supported, patched version and re-test the features that use it.",
  },
  "tls-expiring": {
    category: "security",
    severity: "serious",
    title: "TLS certificate expires soon",
    description: "When the certificate expires, browsers block the site with a full-page warning.",
    recommendation: "Renew the certificate (or fix automatic renewal) before it expires.",
  },

  // ── Content (deterministic text statistics) ─────────────────────────────
  "readability-low": {
    category: "content",
    severity: "minor",
    title: "Text is hard to read",
    description: "The main text scores as very difficult on the language's reading-ease formula.",
    recommendation:
      "Use shorter sentences and simpler words; break up dense passages with headings and lists.",
  },
  "long-sentences": {
    category: "content",
    severity: "minor",
    title: "Long sentences",
    description: "Sentences are long on average, which makes text slower to read and scan.",
    recommendation: "Aim for 15–20 words per sentence; split sentences that carry several ideas.",
  },
  "long-paragraphs": {
    category: "content",
    severity: "minor",
    title: "Walls of text",
    description: "Several paragraphs exceed 150 words; on a phone each fills more than a screen.",
    recommendation: "Split long paragraphs and add subheadings, lists or images.",
  },
  "near-duplicate-content": {
    category: "content",
    severity: "moderate",
    title: "Nearly identical to another page",
    description: "The main text is almost the same as on other pages (SimHash of word shingles).",
    recommendation:
      "Make each page's content distinct, merge the pages, or mark one as canonical for the other.",
  },
  "content-stale": {
    category: "content",
    severity: "minor",
    title: "Content may be outdated",
    description: "The page's own publication or modification date is more than three years old.",
    recommendation: "Review the content; update facts, dates and links, then update the modified date.",
  },

  // ── UX ──────────────────────────────────────────────────────────────────
  "no-navigation": {
    category: "ux",
    severity: "moderate",
    title: "No navigation menu",
    description: "The page has no navigation element or menu links, so visitors can't move around the site.",
    recommendation: "Add the site's main navigation (a <nav> with links to the key sections).",
  },
  "no-site-search": {
    category: "ux",
    severity: "minor",
    title: "No search on a large site",
    description: "The site has many pages but no search field was found on any crawled page.",
    recommendation: "Add site search, at least on the homepage and in the header.",
  },
  "too-many-links": {
    category: "ux",
    severity: "minor",
    title: "Very many links on one page",
    description: "Hundreds of links make it hard to find the important ones.",
    recommendation: "Group links into categories, move rarely used ones to sub-pages, trim mega menus.",
  },
  "autoplay-media": {
    category: "ux",
    severity: "moderate",
    title: "Media plays automatically with sound",
    description:
      "Audio or unmuted video starts on its own, which startles visitors and interferes with screen readers.",
    recommendation: "Don't autoplay sound; if video must autoplay, mute it and give visible controls.",
  },
  "overlay-on-load": {
    category: "ux",
    severity: "serious",
    title: "Large overlay covers the page",
    description:
      "After load, a fixed element (pop-up, banner or interstitial) covered much of the phone screen.",
    recommendation:
      "Use a small, dismissible banner instead of a full-screen overlay; never block the content on arrival.",
  },
  "sticky-header-tall": {
    category: "ux",
    severity: "minor",
    title: "Sticky header takes much of the screen",
    description: "A fixed or sticky bar occupies a large share of the phone screen while scrolling.",
    recommendation: "Keep sticky bars under ~15% of the screen height, or hide them while scrolling down.",
  },

  // ── Mobile (layout measured at 6 viewports in Chrome) ───────────────────
  "viewport-not-device-width": {
    category: "mobile",
    severity: "serious",
    title: "Viewport not set to device width",
    description: "The viewport meta tag fixes a width instead of using the device's, so phones zoom out.",
    recommendation: 'Use <meta name="viewport" content="width=device-width, initial-scale=1">.',
  },
  "horizontal-scroll": {
    category: "mobile",
    severity: "serious",
    title: "Page is wider than the screen",
    description: "Content overflows the viewport horizontally, so visitors must scroll sideways.",
    recommendation:
      "Find the listed elements; use max-width: 100%, flexible widths and wrapping instead of fixed pixel widths.",
  },
  "small-text": {
    category: "mobile",
    severity: "moderate",
    title: "Text too small on phones",
    description: "A large share of the visible text renders below 12 CSS pixels on a phone.",
    recommendation: "Use at least 16px for body text on mobile and avoid shrinking text in media queries.",
  },

  "no-outgoing-links": {
    category: "seo",
    severity: "minor",
    title: "Dead end",
    description: "The page's content links to no other page on the site.",
    recommendation: "Add links to related pages so visitors and crawlers can continue.",
  },
};

export const SEVERITY_RANK = { critical: 3, serious: 2, moderate: 1, minor: 0 };

/** Build a finding from a rule id plus specifics. */
export function finding(
  ruleId,
  {
    pageId = null,
    evidence = null,
    title,
    description,
    severity,
    confidence = 1,
    source = "rule",
    detectedBy = "rule",
    wcag,
    needsReview = false,
  } = {},
) {
  const rule = RULES[ruleId];
  if (!rule) throw new Error(`Unknown rule ${ruleId}`);
  return {
    pageId,
    category: rule.category,
    ruleId,
    severity: severity ?? rule.severity,
    title: title ?? rule.title,
    description: description ?? rule.description,
    recommendation: rule.recommendation,
    evidence,
    source,
    detectedBy,
    confidence,
    needsReview,
    wcag: wcag ?? rule.wcag ?? null,
  };
}
