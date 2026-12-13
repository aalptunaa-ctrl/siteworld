/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import http from "node:http";

const HARD_PARAGRAPH =
  "Notwithstanding the aforementioned organizational considerations, the implementation of comprehensive institutional methodologies necessitates the systematic evaluation of interdependent operational characteristics, particularly regarding the administrative responsibilities associated with multidimensional infrastructural transformation initiatives, which consequently require extraordinarily meticulous documentation, substantial interdepartmental coordination, and continuous reassessment of predetermined performance indicators throughout successive implementation phases. Furthermore, contemporary organizational theorists characteristically emphasize the indispensability of methodological consistency.";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const PRODUCTS = ["Alpine Tent", "Trail Pack 30L", "Down Jacket", "Head Torch"];
const SHOP_PAGE = `<!doctype html><html lang="en"><head><title>Trail Shop</title>
<style>body{background:#0f172a;color:#e2e8f0;font-family:Georgia,serif}.btn{background:#16a34a;color:#fff;padding:10px 16px;border-radius:8px;display:inline-block}.grid{display:flex;gap:12px}</style></head>
<body><header><a href="/"><img src="/logo.png" alt="Trail logo" width="80" height="30"></a><nav><a href="/">Home</a> <a href="/about">About</a></nav></header>
<main>
<section class="hero" style="min-height:300px"><h1>Gear for every trail</h1><p>Hand-picked equipment for long days outside, tested by our own guides.</p><a class="btn" href="/blog">Read the journal</a></section>
<section class="products"><h2>Best sellers</h2><div class="grid">${PRODUCTS.map(
  (n, i) =>
    `<div class="card"><img src="/p${i}.jpg" alt="${n}" width="200" height="150"><h3>${n}</h3><p>Built for wet weather and rough ground.</p><span>USD ${(i + 1) * 49}.00</span><a href="/blog/post-1">Add to cart</a></div>`,
).join("")}</div></section>
<section class="stats"><h2>In numbers</h2><p>12k+ happy hikers</p><p>98% would recommend us</p><p>35 years outdoors</p></section>
<section class="faq"><h2>Questions</h2><details><summary>Do you ship abroad?</summary><p>Yes, to 30 countries.</p></details><details><summary>Can I return gear?</summary><p>Within 60 days, unused.</p></details></section>
<section class="contact"><h2>Contact us</h2><p>Write to <a href="mailto:hi@example.org">hi@example.org</a></p>
<form action="/contact" method="post"><label for="n">Name</label><input id="n" name="name" required><label for="e">Email</label><input id="e" type="email" name="email" required><textarea name="msg" placeholder="Message"></textarea><button type="submit">Send</button></form></section>
</main><footer><a href="/legal">Legal</a><p>© 2026 Trail Shop</p></footer></body></html>`;

/**
 * A small local website for crawler tests. Records every request path so
 * tests can assert what was (and wasn't) fetched.
 */
export async function startFixtureSite() {
  const requests = [];
  let origin = "";
  const page = (title, body, { lang = "en" } = {}) =>
    `<!doctype html><html lang="${lang}"><head><title>${title}</title><meta name="description" content="${title} page"></head>
     <body><header><nav><a href="/">Home</a> <a href="/about">About</a> <a href="/blog">Blog</a></nav></header>
     <main>${body}</main><footer><a href="/legal">Legal</a></footer></body></html>`;

  const routes = {
    "/robots.txt": () => ({
      type: "text/plain",
      body: `User-agent: *\nDisallow: /private\n\nSitemap: ${origin}/sitemap.xml\n`,
    }),
    "/sitemap.xml": () => ({
      type: "application/xml",
      body: `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
        <url><loc>${origin}/</loc></url><url><loc>${origin}/about</loc></url><url><loc>${origin}/hidden</loc></url></urlset>`,
    }),
    "/": () => ({
      body: page(
        "Home",
        `<h1>Welcome</h1><p>Intro words for the home page of this fixture site.</p>
         <h2>Latest</h2><p>Read <a href="/blog/post-1?utm_source=home">the first post</a> or <a href="/old">an old link</a>.</p>
         <h2>More</h2><a href="/missing">Missing page</a> <a href="/private/secret">Secret</a>
         <a href="https://example.org/">External</a> <a href="mailto:hi@example.org">Mail</a> <a href="/file.pdf">PDF</a>
         <a href="/app">App</a><img src="/a.png"><img src="/b.png" alt="B">`,
      ),
    }),
    "/about": () => ({
      body: page(
        "About",
        "<h1>About us</h1><p>We make fixtures.</p><a href='/guide'>Our guide</a> <a href='/secure'>Security</a>",
      ),
    }),
    // Phase 4 problems: hard text, old jQuery, stale date, weak headers and cookies,
    // and a layout that breaks on phones (fixed-width block, tiny text, full-screen overlay).
    "/guide": () => ({
      headers: {
        server: "Apache/2.4.1",
        "set-cookie": ["sid=abc123; Path=/", "pref=dark; Path=/; HttpOnly; SameSite=Lax"],
      },
      body: `<!doctype html><html lang="en"><head><title>The comprehensive organizational guide</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta property="article:published_time" content="2015-03-01T10:00:00Z">
        <script src="/js/jquery-1.11.1.min.js"></script></head>
        <body><header><nav><a href="/">Home</a> <a href="/about">About</a></nav></header><main>
        <h1>Guide</h1>
        ${Array.from({ length: 4 }, () => `<p>${HARD_PARAGRAPH}</p>`).join("")}
        <div style="width:900px;background:#eee">A fixed-width comparison table that is wider than phones.</div>
        <p style="font-size:9px">${"fine print that is far too small to read comfortably on a phone screen and ".repeat(12)}end.</p>
        </main>
        <div id="promo" style="position:fixed;left:0;right:0;top:30%;bottom:0;background:#000c;color:#fff">Subscribe now!</div>
        </body></html>`,
    }),
    // Not linked: a storefront for the content-extraction test (cards, prices, stats, FAQ, form).
    "/shop": () => ({ body: SHOP_PAGE }),
    "/secure": () => ({
      headers: {
        "content-security-policy": "default-src 'self'; frame-ancestors 'self'",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "set-cookie": "sid=xyz; Path=/; HttpOnly; SameSite=Lax",
      },
      body: page("Security", "<h1>Security</h1><p>Headers are set on this page.</p>"),
    }),
    "/blog": () => ({
      body: page(
        "Blog",
        `<h1>Blog</h1><a href="/blog/post-1">Post 1</a> <a href="/blog/post-2">Post 2</a> <a href="/blog?page=2">Next page</a>`,
      ),
    }),
    "/blog/post-1": () => ({ body: page("Post 1", "<h1>Post one</h1><p>Text.</p><a href='/blog'>Back</a>") }),
    "/blog/post-2": () => ({
      body: page("Post 2", "<h1>Post two</h1><p>Text.</p><a href='/blog#top'>Back</a>"),
    }),
    "/legal": () => ({ body: page("Legal", "<h1>Legal</h1><a href='/escape'>Escape</a>") }),
    "/hidden": () => ({ body: page("Hidden", "<h1>Only in the sitemap</h1>") }),
    "/app": () => ({
      body: `<!doctype html><html><head><title>App</title></head><body><div id="root"></div><script>/* SPA */</script></body></html>`,
    }),
    // Not linked from anywhere: an AMD (RequireJS-style) page for the axe loader regression test.
    "/amd": () => ({
      body: `<!doctype html><html lang="en"><head><title>AMD page</title><script>window.define=function(){};window.define.amd=true;</script></head><body><main><h1>AMD</h1><img src="/x.png"></main></body></html>`,
    }),
    "/old": () => ({ status: 301, location: "/blog/post-2" }),
    "/escape": () => ({ status: 302, location: "http://10.0.0.1/admin" }),
  };

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, origin);
    requests.push(url.pathname + url.search);
    const route = routes[url.pathname];
    if (url.pathname === "/blog" && url.searchParams.get("page") === "2") {
      res.writeHead(200, { "content-type": "text/html" });
      return res.end(page("Blog page 2", "<h1>Blog, page 2</h1><a href='/blog'>Back</a>"));
    }
    // Images: a real (tiny) PNG, so browsers lay them out like loaded images.
    if (!route && /\.(png|jpe?g)$/.test(url.pathname) && url.pathname !== "/file.pdf") {
      res.writeHead(200, { "content-type": "image/png" });
      return res.end(TINY_PNG);
    }
    if (!route) {
      res.writeHead(404, { "content-type": "text/html" });
      return res.end(page("Not found", "<h1>404</h1>"));
    }
    const r = route();
    if (r.location) {
      res.writeHead(r.status, { location: r.location });
      return res.end();
    }
    res.writeHead(r.status ?? 200, { "content-type": r.type ?? "text/html; charset=utf-8", ...r.headers });
    res.end(r.body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  origin = `http://127.0.0.1:${port}`;
  return {
    origin,
    port,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
    /** Guard for tests: only this loopback server is reachable. */
    guard: Object.freeze({
      isAllowedAddress: (a) => a === "127.0.0.1",
      allowedPorts: new Set(["", "80", "443", String(port)]),
    }),
  };
}
