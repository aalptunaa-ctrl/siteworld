/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Technology signatures. Every detection names the signal that matched, so
 * the UI can show *why* SiteWorld believes a site uses something.
 *
 * Signal kinds:
 * - header:    response header matches (name → regex)
 * - cookie:    a cookie name the server set matches
 * - generator: <meta name="generator"> matches
 * - script:    a <script src> URL matches (version captured from the URL when possible)
 * - style:     a stylesheet URL matches
 * - html:      a marker in the HTML source (checked by the extractor, stored as ids)
 *
 * Confidence: 1 for a self-declared generator/header, 0.9 for a framework's
 * unique marker, 0.8 for a library file name, 0.6 for weaker hints.
 */

/** Markers searched in the raw HTML by the extractor. id → regex. */
export const HTML_MARKERS = {
  "next-data": /<script[^>]+id=["']__NEXT_DATA__["']/i,
  "next-app": /\/_next\/static\//i,
  nuxt: /<div[^>]+id=["']__nuxt["']|window\.__NUXT__/i,
  gatsby: /<div[^>]+id=["']___gatsby["']/i,
  "react-root": /data-reactroot/i,
  angular: /\sng-version=["']/i,
  angularjs: /\sng-app[=\s>"']/i,
  vue: /\sdata-v-[0-9a-f]{6,8}[=\s>]/i,
  svelte: /class=["'][^"']*svelte-[a-z0-9]{5,8}/i,
  astro: /<astro-island|\sdata-astro-cid-/i,
  wordpress: /\/wp-content\/|\/wp-includes\//i,
  drupal: /drupal-settings-json|\/sites\/default\/files\//i,
  joomla: /\/media\/jui\/|\/components\/com_/i,
  shopify: /cdn\.shopify\.com|Shopify\.theme/i,
  wix: /static\.wixstatic\.com|wix-bolt/i,
  squarespace: /static1\.squarespace\.com|Static\.SQUARESPACE_CONTEXT/i,
  webflow: /data-wf-page=|website-files\.com/i,
  woocommerce: /woocommerce/i,
  magento: /Magento_|mage\/cookies/i,
  prestashop: /prestashop/i,
  ghost: /ghost-(?:url|sdk)|content="Ghost/i,
  hubspot: /js\.hs-scripts\.com|hs-analytics/i,
  gtm: /googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]{4,}/i,
  ga4: /googletagmanager\.com\/gtag\/js\?id=G-/i,
  ua: /google-analytics\.com\/(?:analytics|ga)\.js|UA-\d{4,}-\d+/i,
  "meta-pixel": /connect\.facebook\.net\/[^"']+\/fbevents\.js/i,
  hotjar: /static\.hotjar\.com/i,
  clarity: /clarity\.ms\/tag/i,
  "cloudflare-insights": /static\.cloudflareinsights\.com/i,
  recaptcha: /google\.com\/recaptcha|gstatic\.com\/recaptcha/i,
  cookiebot: /consent\.cookiebot\.com/i,
  onetrust: /cdn\.cookielaw\.org|optanon/i,
  intercom: /widget\.intercom\.io/i,
  tailwind: /class=["'][^"']*\b(?:flex|grid) [^"']*\b(?:px|py|mt|mb)-\d/i,
};

/**
 * @typedef {{ name: string, category: string, website?: string,
 *   header?: Record<string, RegExp>, cookie?: RegExp, generator?: RegExp,
 *   script?: RegExp, style?: RegExp, html?: string[], confidence?: number }} Signature
 * Regexes with a capture group capture the version.
 */
/** @type {Signature[]} */
export const SIGNATURES = [
  // ── Frameworks ──
  {
    name: "Next.js",
    category: "framework",
    header: { "x-powered-by": /next\.js\s*([\d.]+)?/i },
    html: ["next-data", "next-app"],
  },
  { name: "Nuxt", category: "framework", html: ["nuxt"], script: /\/_nuxt\// },
  { name: "Gatsby", category: "framework", html: ["gatsby"], generator: /gatsby\s*([\d.]+)?/i },
  { name: "Astro", category: "framework", html: ["astro"], generator: /astro\s*v?([\d.]+)?/i },
  {
    name: "React",
    category: "javascript-library",
    html: ["react-root", "next-data", "gatsby"],
    script: /react(?:-dom)?(?:\.production)?(?:\.min)?\.js|react@([\d.]+)/i,
    confidence: 0.7,
  },
  {
    name: "Vue.js",
    category: "javascript-library",
    html: ["vue", "nuxt"],
    script: /vue(?:\.runtime)?(?:\.global)?(?:\.prod)?(?:\.min)?\.js|vue@([\d.]+)/i,
    confidence: 0.6,
  },
  { name: "Angular", category: "framework", html: ["angular"] },
  {
    name: "AngularJS",
    category: "framework",
    html: ["angularjs"],
    script: /angular(?:js)?[/-]?([\d.]+)?\/?angular(?:\.min)?\.js|angular\.min\.js/i,
  },
  { name: "Svelte", category: "framework", html: ["svelte"], confidence: 0.7 },
  // ── CMS / commerce / builders ──
  {
    name: "WordPress",
    category: "cms",
    generator: /wordpress\s*([\d.]+)?/i,
    html: ["wordpress"],
    header: { link: /api\.w\.org/i },
  },
  {
    name: "WooCommerce",
    category: "ecommerce",
    generator: /woocommerce\s*([\d.]+)?/i,
    html: ["woocommerce"],
    confidence: 0.7,
  },
  {
    name: "Drupal",
    category: "cms",
    generator: /drupal\s*([\d.]+)?/i,
    header: { "x-generator": /drupal\s*([\d.]+)?/i },
    html: ["drupal"],
  },
  { name: "Joomla", category: "cms", generator: /joomla!?\s*([\d.]+)?/i, html: ["joomla"] },
  { name: "Ghost", category: "cms", generator: /ghost\s*([\d.]+)?/i, html: ["ghost"] },
  {
    name: "Shopify",
    category: "ecommerce",
    header: { "x-shopid": /./, "x-shopify-stage": /./ },
    html: ["shopify"],
  },
  { name: "Magento", category: "ecommerce", html: ["magento"], cookie: /^(?:frontend|mage-cache-storage)$/ },
  {
    name: "PrestaShop",
    category: "ecommerce",
    generator: /prestashop/i,
    html: ["prestashop"],
    cookie: /^PrestaShop-/,
  },
  {
    name: "Wix",
    category: "site-builder",
    generator: /wix\.com/i,
    html: ["wix"],
    header: { "x-wix-request-id": /./ },
  },
  { name: "Squarespace", category: "site-builder", generator: /squarespace/i, html: ["squarespace"] },
  { name: "Webflow", category: "site-builder", generator: /webflow/i, html: ["webflow"] },
  { name: "HubSpot", category: "marketing", html: ["hubspot"], cookie: /^__hs/ },
  // ── Libraries ──
  {
    name: "jQuery",
    category: "javascript-library",
    script: /jquery[.-]?([\d]+\.[\d]+(?:\.[\d]+)?)?(?:\.slim)?(?:\.min)?\.js|jquery\/([\d.]+)\//i,
  },
  {
    name: "jQuery UI",
    category: "javascript-library",
    script: /jquery-ui[.-]?([\d.]+)?(?:\.min)?\.js|jqueryui\/([\d.]+)\//i,
  },
  {
    name: "Bootstrap",
    category: "ui-framework",
    script:
      /bootstrap[.-]?([\d]+\.[\d]+(?:\.[\d]+)?)?(?:\.bundle)?(?:\.min)?\.js|bootstrap@([\d.]+)|bootstrap\/([\d.]+)\//i,
    style:
      /bootstrap[.-]?([\d]+\.[\d]+(?:\.[\d]+)?)?(?:\.min)?\.css|bootstrap@([\d.]+)|bootstrap\/([\d.]+)\//i,
  },
  { name: "Tailwind CSS", category: "ui-framework", html: ["tailwind"], style: /tailwind/i, confidence: 0.6 },
  {
    name: "Font Awesome",
    category: "font",
    style: /font-?awesome[^"']*?([\d]+\.[\d]+(?:\.[\d]+)?)?/i,
    script: /fontawesome|kit\.fontawesome\.com/i,
  },
  { name: "Google Fonts", category: "font", style: /fonts\.googleapis\.com/i },
  { name: "Lodash", category: "javascript-library", script: /lodash(?:\.min)?\.js|lodash@([\d.]+)/i },
  {
    name: "Moment.js",
    category: "javascript-library",
    script: /moment(?:\.min)?\.js|moment@([\d.]+)|moment\.js\/([\d.]+)\//i,
  },
  { name: "core-js", category: "javascript-library", script: /core-js/i, confidence: 0.6 },
  // ── Analytics / tags / marketing ──
  {
    name: "Google Tag Manager",
    category: "tag-manager",
    html: ["gtm"],
    script: /googletagmanager\.com\/gtm\.js/i,
  },
  {
    name: "Google Analytics 4",
    category: "analytics",
    html: ["ga4"],
    script: /googletagmanager\.com\/gtag\/js\?id=G-/i,
  },
  {
    name: "Universal Analytics (retired)",
    category: "analytics",
    html: ["ua"],
    script: /google-analytics\.com\/(?:analytics|ga)\.js/i,
  },
  { name: "Meta Pixel", category: "advertising", html: ["meta-pixel"] },
  { name: "Hotjar", category: "analytics", html: ["hotjar"] },
  { name: "Microsoft Clarity", category: "analytics", html: ["clarity"] },
  { name: "Cloudflare Web Analytics", category: "analytics", html: ["cloudflare-insights"] },
  { name: "Intercom", category: "live-chat", html: ["intercom"] },
  { name: "reCAPTCHA", category: "security", html: ["recaptcha"] },
  { name: "Cookiebot", category: "consent", html: ["cookiebot"] },
  { name: "OneTrust", category: "consent", html: ["onetrust"] },
  // ── Servers / hosting / CDN ──
  { name: "Nginx", category: "web-server", header: { server: /nginx(?:\/([\d.]+))?/i }, confidence: 1 },
  { name: "Apache", category: "web-server", header: { server: /apache(?:\/([\d.]+))?/i }, confidence: 1 },
  {
    name: "Microsoft IIS",
    category: "web-server",
    header: { server: /microsoft-iis(?:\/([\d.]+))?/i },
    confidence: 1,
  },
  { name: "LiteSpeed", category: "web-server", header: { server: /litespeed/i }, confidence: 1 },
  { name: "Caddy", category: "web-server", header: { server: /caddy/i }, confidence: 1 },
  { name: "Cloudflare", category: "cdn", header: { server: /cloudflare/i, "cf-ray": /./ }, confidence: 1 },
  {
    name: "Amazon CloudFront",
    category: "cdn",
    header: { via: /cloudfront/i, "x-amz-cf-id": /./ },
    confidence: 1,
  },
  { name: "Fastly", category: "cdn", header: { "x-served-by": /cache-/i, via: /varnish/i }, confidence: 0.8 },
  {
    name: "Akamai",
    category: "cdn",
    header: { server: /akamai/i, "x-akamai-transformed": /./ },
    confidence: 0.9,
  },
  { name: "Vercel", category: "hosting", header: { server: /vercel/i, "x-vercel-id": /./ }, confidence: 1 },
  {
    name: "Netlify",
    category: "hosting",
    header: { server: /netlify/i, "x-nf-request-id": /./ },
    confidence: 1,
  },
  { name: "GitHub Pages", category: "hosting", header: { server: /github\.com/i }, confidence: 1 },
  {
    name: "PHP",
    category: "language",
    header: { "x-powered-by": /php(?:\/([\d.]+))?/i },
    cookie: /^PHPSESSID$/,
    confidence: 0.9,
  },
  {
    name: "ASP.NET",
    category: "framework",
    header: { "x-powered-by": /asp\.net/i, "x-aspnet-version": /([\d.]+)/ },
    cookie: /^ASP\.NET_SessionId$/,
    confidence: 0.9,
  },
  { name: "Express", category: "framework", header: { "x-powered-by": /express/i }, confidence: 1 },
  { name: "Java", category: "language", cookie: /^JSESSIONID$/, confidence: 0.8 },
];

/**
 * Library versions with publicly documented vulnerabilities or end of life.
 * Only well-known, version-bounded advisories; the finding cites them.
 */
export const VULNERABLE_LIBRARIES = [
  {
    name: "jQuery",
    below: "3.5.0",
    advisory: "CVE-2020-11022 / CVE-2020-11023 (XSS in htmlPrefilter, fixed in 3.5.0)",
  },
  {
    name: "jQuery UI",
    below: "1.13.2",
    advisory: "CVE-2021-41182/41183/41184 and CVE-2022-31160 (XSS, fixed in 1.13.0–1.13.2)",
  },
  {
    name: "Bootstrap",
    below: "3.4.1",
    advisory: "CVE-2019-8331 / CVE-2018-14042 (XSS in tooltip/popover data attributes)",
  },
  {
    name: "Bootstrap",
    from: "4.0.0",
    below: "4.3.1",
    advisory: "CVE-2019-8331 (XSS in tooltip/popover data-template, fixed in 4.3.1)",
  },
  { name: "AngularJS", from: "0", below: "999", advisory: "AngularJS reached end of life in January 2022" },
  { name: "Moment.js", from: "0", below: "2.29.4", advisory: "CVE-2022-31129 (ReDoS in RFC 2822 parsing)" },
  {
    name: "Lodash",
    from: "0",
    below: "4.17.21",
    advisory: "CVE-2021-23337 / CVE-2020-8203 (command injection, prototype pollution)",
  },
];

/** Compare dotted versions. */
export function compareVersions(a, b) {
  const pa = String(a)
    .split(".")
    .map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b)
    .split(".")
    .map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}
