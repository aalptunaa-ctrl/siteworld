# SiteWorld Website Intelligence Engine — Integration Plan

Phase 1 deliverable: assessment of the existing codebase and the plan for
turning SiteWorld into a full website intelligence platform. Written
2026-11-12 against the code at that date.

## 1. Where the codebase stands

SiteWorld today is a **client-side** application: plain JavaScript (ES modules,
`.js`/`.jsx` — the owner asked for no TypeScript), Next.js 16 App Router with
Cache Components, React Three Fiber, Zustand, TanStack Query, Zod. ~11.4k lines,
106 passing unit tests. There is **no backend yet**: no database, no API routes,
no crawler, no job queue, no authentication, no AI integration. All world data
comes from two fictional demo fixtures.

### Reusable as-is

| Module                                | What it already does                                                                                       | Role in the engine                                         |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `features/world/graph/url.js`         | URL normalization, internal/external test, tracking-param policy                                           | Crawler URL frontier and dedup key                         |
| `features/world/graph/algorithms.js`  | BFS depth, weighted PageRank, connected components, orphans                                                | Architecture intelligence (add betweenness, clustering)    |
| `features/world/graph/build-graph.js` | `SiteSnapshot` → `WebsiteGraph` with depth, importance, districts, health                                  | Unchanged consumer of crawler output                       |
| `features/world/graph/classify.js`    | URL-based district and page-type rules                                                                     | Baseline classification; AI refines it separately          |
| `features/analysis/rules.js`          | Deterministic rules: HTTP errors, broken links, titles, descriptions, H1, alt text, slow response, orphans | Seed of the rule engine; split into per-category analyzers |
| `features/world/engine/*`             | Deterministic town/organic layouts, houses, roads, interiors                                               | Renders real scans with no change                          |
| `features/world/hud/*`, `labels/*`    | Detail panel, issue list, filters, search, legend                                                          | Extend with scores and analysis tabs                       |
| `features/scan/validate-url.js`       | Form-level URL hygiene                                                                                     | Kept; real SSRF defense is added server-side               |
| `services/api-client.js`              | Zod-validated API envelope client                                                                          | Every new endpoint uses it                                 |
| `services/world-data-source.js`       | `loadWorld(id) → { source, meta, graph, world }`                                                           | Add a `scan` implementation backed by the API              |
| `types/common.js` `Measured`          | measured / estimated / unavailable values                                                                  | The trust model for every metric                           |
| `lib/errors.js` `AppError`            | Typed errors with user-facing copy                                                                         | Server responses map to these codes                        |

The data contracts were designed for this step: `source: "demo" | "scan"`
everywhere, `Measured<T>` for metrics, `page.sections` with links per section,
and the issue shape (`category`, `severity`, `ruleId`, `evidence`, `detectedBy`).

### Missing

Backend runtime, persistence, crawler, headless browser, Lighthouse, job
queue, AI provider layer, auth, dashboards, history, reports, competitors.

## 2. Target architecture

Two processes sharing one codebase:

```
┌──────────────── Next.js app ────────────────┐      ┌──────────── Worker (node) ────────────┐
│ app/(site), app/(world), app/(dashboard)    │      │ src/server/worker.js                  │
│ app/api/**/route.js  ── thin handlers       │      │  queue consumers:                     │
│   └─ src/server/services/*  (business)      │      │   scan.crawl → page.fetch             │
│        └─ src/server/repositories/* (DB)    │      │   page.analyze (per category)         │
│ SSE: /api/scans/[id]/events                 │◀────▶│   site.analyze → score → ai.report    │
└─────────────────────────────────────────────┘ DB + │  Playwright browser pool, Lighthouse  │
                                               queue └───────────────────────────────────────┘
```

Crawling, browsers and Lighthouse never run inside a request handler. The
worker is a long-running process (`npm run worker`) — this also means the app
cannot be deployed as serverless-only; it needs one host (or container) for
the worker.

### New server modules (`src/server/`, never imported by client code)

```
server/
  env.js                 server-only env (DB, queue, AI keys) validated with Zod
  db.js                  Prisma client
  queue/                 queue adapter + job definitions (crawl, analyze, score, report)
  security/
    ssrf.js              DNS resolution, IP range blocklist, redirect re-validation, port policy
    safe-fetch.js        fetch with pinned address, size/time limits, redirect cap
  crawler/
    robots.js  sitemap.js  frontier.js  fetch-page.js  render-page.js  extract.js
  analyzers/             one module per category, all returning Findings + Metrics
    technical.js seo.js performance.js accessibility.js ux.js content.js
    security.js mobile.js technology.js conversion.js architecture.js
  scoring/               formulas, weights, page and site scores, history diffs
  ai/                    provider abstraction, prompts, response validation, grounding
  reports/               CSV and PDF generation
  services/  repositories/
```

### Analyzer contract

Every analyzer is a pure-ish function over captured artifacts (HTML, rendered
DOM snapshot, headers, timings, Lighthouse JSON, axe results, screenshots):

```js
analyze(pageArtifacts, siteContext) → {
  metrics:  [{ key, value: Measured, source }],
  findings: [{
    ruleId, category, severity,            // critical | serious | moderate | minor
    title, description, recommendation,
    evidence: { url, selector?, html?, value?, expected?, screenshotRef? },
    source: "measured" | "rule" | "ai" | "estimate",
    confidence: 0–1,
    wcag?: ["1.4.3"],                      // only when the rule maps to a criterion
  }],
}
```

The rule engine and AI never share a code path: AI output is stored as a
separate interpretation linked to the findings it cites, validated with Zod,
and rejected if it references URLs or finding ids that don't exist in the scan.

## 3. Data model (Prisma, draft)

`Project` (site, root URL, normalized host, settings, weights) → `Scan`
(status, stage, limits, counters, timings, cancel/resume cursor) → `Page`
(per scan: URL, normalized URL, canonical, status, redirect chain, depth,
timings, sizes, content hash, sections JSON) → `Link` (source page, target URL,
target page?, anchor, type, rel, broken) → `Metric` (page or site, key, value,
unit, status measured/estimated/unavailable, source, device) → `Finding`
(category, severity, ruleId, evidence JSON, source, confidence, fingerprint for
cross-scan diffing) → `Score` (scope page/site, category, value or null,
formula version, inputs JSON) → `Recommendation` (AI or rule, cited finding
ids, effort, priority, confidence) → `Report` (format, status, file).
Plus `CrawlQueueItem` (frontier persisted for resume), `Artifact`
(screenshots, Lighthouse JSON — stored on disk/object storage, path in DB),
`CompetitorLink` (project ↔ project), `ChatMessage` (consultant history).

Pages, links, findings and metrics belong to a **scan**, so scans never mix.
Finding `fingerprint` = hash(ruleId, normalized URL, selector) lets history
show new / resolved / recurring issues.

## 4. Pipeline

1. **Create scan** — validate URL (form + server SSRF check), dedupe running
   scans per project, enqueue `scan.crawl`.
2. **Crawl** — robots.txt (user-agent rules, crawl-delay), sitemap(s) incl.
   indexes, frontier persisted in DB (resume after interruption), normalization
   and canonical handling, loop/trap guards (max depth, max pages, max query
   variants per path, pagination detection), per-host rate limit. HTTP fetch
   first; Playwright render when the HTML looks client-rendered (empty body,
   framework root, big text gap between raw and rendered DOM).
3. **Per-page analysis** — technical, SEO, content, security headers, technology
   from raw + rendered DOM; axe-core in the browser; screenshots at 6 viewports
   for mobile checks; Lighthouse (mobile + desktop) on a bounded sample:
   homepage, top pages by importance, one per page template.
4. **Site analysis** — duplicates (content hash/shingles), sitemap coverage,
   orphans (sitemap-only URLs), graph metrics (in/out degree, PageRank,
   betweenness on ≤ 5k nodes, clusters), conversion journey.
5. **Scoring** — transparent formulas (below), stored with formula version.
6. **AI** — executive summary, top 10, hidden opportunities, quick wins,
   strategy, 30/60/90 plan, all generated from stored findings; consultant
   chat answers with retrieval over the scan's findings and metrics.
7. **World** — the scan becomes a `SiteSnapshot`; the existing graph and town
   engines render it with `source: "scan"`. Live SSE events grow the town
   while crawling.

## 5. Scoring

Per category and page: `score = 100 − Σ deduction(severity) × weight(rule)`,
clamped to 0–100, deductions capped per rule so one repeated issue can't zero a
score. Site category score = importance-weighted mean of page scores plus
site-level deductions. Overall Health Index = weighted mean of category scores
with configurable weights.

A category with insufficient measurements reports **unavailable** (and its
coverage %) instead of a number; the Health Index is computed only over
available categories and shows which ones are missing. Performance comes only
from Lighthouse lab data and is always labelled "lab", never field/CrUX.

## 6. What the engine will not claim

Rankings, impressions, clicks, traffic, revenue, conversion rates, user
behavior, or "secure" verdicts — none of these come from a crawl. They appear
only if an external source (e.g. Search Console) is connected later, and are
labelled with that source. Security checks are passive: headers, TLS,
cookies, mixed content, exposed-file indicators via already-linked resources;
no probing, fuzzing or exploit attempts. Grammar/readability use deterministic
metrics where possible; anything judged by AI is labelled as AI interpretation.

## 7. Phases and acceptance

| #   | Scope                                                                                                                     | Done when                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | This plan                                                                                                                 | Plan agreed; open decisions answered                                                                      |
| 2   | Backend foundation + crawler: DB, queue, worker, SSRF-safe fetch, robots, sitemap, frontier, resume/cancel, scan API, SSE | A real public site is crawled; pages and links persisted; progress streams; town renders `source: "scan"` |
| 3   | Technical, SEO, performance (Lighthouse), accessibility (axe-core)                                                        | Findings with evidence for each; WCAG mapping for axe rules                                               |
| 4   | UX, content, mobile (6 viewports + screenshots), security, technology                                                     | Same evidence standard; screenshots stored                                                                |
| 5   | Conversion & business intelligence                                                                                        | Purpose, CTAs, trust signals, journeys, e-commerce checks                                                 |
| 6   | Graph intelligence in the 3D world                                                                                        | Betweenness, clusters, bottlenecks; problem and high-value houses highlighted; click → full analysis      |
| 7   | AI layer + consultant                                                                                                     | Grounded, cited reports; answers refuse when data is missing                                              |
| 8   | Scoring, dashboards, history, CSV/PDF                                                                                     | Page table, issue explorer, scan diff, exports                                                            |
| 9   | Competitors                                                                                                               | Side-by-side comparison from each site's own scan                                                         |
| 10  | Hardening                                                                                                                 | Load test (thousands of pages), security review, E2E tests                                                |

Each phase ends with lint, unit tests, integration tests against a local
fixture site, a real crawl of a public test site, and a report of what is
and isn't done.

## 8. Risks

- **Cost and time per scan.** Rendering and Lighthouse are slow (seconds per
  page). Full Lighthouse on thousands of pages is impractical; sampling is
  explicit in the UI.
- **Crawling third-party sites** needs a clear User-Agent, robots compliance and
  conservative rate limits; some sites will block headless browsers.
- **SSRF** is the main security risk of the whole product; every request,
  including redirects and browser sub-requests, goes through the network guard.
- **AI hallucination** is contained by citation validation; if no AI key is
  configured, every non-AI feature still works.
- **Deployment** needs a persistent worker host, a database and a queue.

## 9. Decisions (2026-11-12)

| Question           | Decision                           | Consequence                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------ | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database and queue | **Start without system installs.** | Prisma with **SQLite** (`prisma/dev.db`) and an in-process job queue whose jobs are persisted in the database, so scans survive restarts and can resume. Both sit behind adapters (`server/db.js`, `server/queue/`); moving to PostgreSQL + Redis/BullMQ later is a configuration change plus a migration, not a rewrite. Until then: one worker process, modest concurrency. |
| AI provider        | **No AI for now.**                 | Phases 2–6 and 8–9 are fully rule-based. The provider-neutral AI layer is built in Phase 7 once a key is available; every screen works without it and says when an AI feature is not configured.                                                                                                                                                                              |
| Language           | **Stay on JavaScript.**            | New server code is `.js` with JSDoc typedefs; Zod validates every boundary (env, API input, DB JSON, AI output).                                                                                                                                                                                                                                                              |

## 10. Phase 2 — delivered (2026-11-12)

**Changed from the plan:** the database is Node's built-in `node:sqlite`
behind `server/db/*` (not Prisma): zero dependencies, no engine download, and
the same repository interface Prisma/PostgreSQL will implement later. JavaScript
rendering uses the installed Chrome through `playwright-core` instead of
downloading Playwright's Chromium (`SITEWORLD_BROWSER_CHANNEL`).

**Built:**

- `server/security/` — IP policy (IPv4/IPv6 private, loopback, link-local,
  metadata, CGNAT, mapped/NAT64/6to4), URL policy, DNS check at connect time
  (undici `lookup`), manual redirects re-validated per hop, size and time caps.
- `server/crawler/` — RFC 9309 robots.txt, sitemaps (index, gzip), persisted
  frontier ordered by depth, redirect resolution, tracking-parameter dedup,
  query-variant trap guard, non-page file skip, `nofollow`, page/depth/time
  limits, crawl-delay, cancel, resume, JS-render detection and rendering with
  per-request network checks, HTML extraction (metadata, headings, links by
  region, images, structured data, sections by H2).
- `server/queue/` — persistent job table, in-process runner started from
  `instrumentation.js`, retries with backoff, interrupted jobs re-queued.
- API: `POST/GET /api/scans`, `GET /api/scans/:id`, `…/cancel`, `…/resume`,
  `…/pages`, `…/snapshot`, `…/events` (SSE with Last-Event-ID replay). JSON
  envelope, Zod validation, same-origin check on POSTs, per-IP rate limit.
- UI: the URL form starts real scans; `/scan` lists recent scans; `/scan/:id`
  shows stages, counters, live activity, discovery details, cancel/resume and
  the page table; `/world/:scanId` opens the scanned site as a town
  (`source: "scan"`), including while a scan is still running.
- Unrecognized URL sections with 2+ pages become their own districts.

**Verified:** 162 unit/integration tests (fixture site covers robots,
sitemap orphans, redirects, 404s, duplicate URLs, SSRF via redirect, JS pages,
cancel/resume); API refusals for private IPs, localhost, metadata endpoint,
IPv6 loopback, a public hostname resolving to 127.0.0.1, unknown domains and
cross-origin POSTs; a real crawl of books.toscrape.com (40-page limit: 555 URLs
discovered, 3,266 links, 0 failures) rendered as a town.

**Known limits:** no authentication yet — run it locally or behind your own
access control; the rate limiter and runner are per process; Chrome resolves
DNS itself, so rendered sub-requests are checked by lookup rather than pinned;
URLs ending in `index.html` aren't folded into their directory, so such sites
get flat streets (to address in Phase 6).

## 11. Phase 3 — delivered (2026-11-12)

**Changed from the plan:** performance is measured with Chrome's own
Performance APIs through Playwright, not Lighthouse. Lighthouse drives its own
browser, so a scanned page's sub-requests (images, scripts, iframes) couldn't
go through the network guard — a page could make the server request internal
addresses. Scores use Lighthouse's published log-normal curves and weights for
FCP, LCP, TBT and CLS (Speed Index isn't measured, weights re-normalized) and
are labelled "SiteWorld lab score", never "Lighthouse".

**Pipeline:** crawl → `scan.analyze` job → rules on every page → axe-core on a
sample (homepage + one page per URL template + by importance, default 12) →
lab performance on a smaller sample (default 4) as desktop and as a throttled
phone (4× CPU, ~Slow 4G) → scores → scan completed. Re-running replaces results.

**Built:** rule catalog (`server/analysis/catalog.js`, 53 rules with severity,
explanation and fix), technical and SEO analyzers, axe-core mapping to WCAG
criteria and levels (best-practice rules carry no criterion; "incomplete"
results are marked for manual review and never lower scores), lab performance
findings (LCP, FCP, TBT, CLS, render-blocking resources, large/legacy images,
possibly uncompressed text, page weight, third-party load), transparent scoring
v1 and the Health Index (unmeasured categories are listed, not counted).
Findings and metrics are stored with evidence, source (measured / rule /
estimate), detector and confidence. API: `/api/scans/:id/analysis`,
`/api/scans/:id/findings`. UI: scores with coverage and sources, findings
explorer (category, severity, search incl. WCAG, grouped by rule, evidence with
selectors and HTML), the 3D world shows stored findings and measured scores.

**Verified:** 177 tests (fixture site; real Chrome for axe, the AMD-page loader
case, and desktop vs mobile lab runs). Real scan of books.toscrape.com (30
pages): Health 84 — technical 82, SEO 85, performance 100 (4 pages, lab),
accessibility 65 (12 pages). Real findings include mixed content (jQuery loaded
over http://), empty meta descriptions, colour contrast 3.85:1 (WCAG 1.4.3),
WCAG 2.2 target size.

**Fixed while verifying in production builds:** axe failed on RequireJS pages
(AMD loader captured it) and in the Next.js production bundle (bundling
rewrote the page-side code and axe's own source). In-page code is now plain
strings (`page-scripts.js`) and `axe-core` is a server external package.

**Known limits:** browser audits cover a sample, not every page; lab numbers
come from one run on the scanning machine; mobile throttling is emulated; the
"uncompressed resources" finding is an estimate (confidence 0.6).

## 12. Phase 4 — delivered (2026-11-13)

**Security (passive).** Every HTML page: HTTPS, HSTS (and max-age), CSP
(header or meta; `'unsafe-inline'` without nonce/hash, `'unsafe-eval'`),
clickjacking protection (X-Frame-Options or `frame-ancestors`), nosniff,
Referrer-Policy, server version disclosure, cookie attributes (Secure,
HttpOnly, SameSite — cookie _values_ are never stored), forms posting to
http://, password fields on http pages, and JavaScript libraries in
documented vulnerable or end-of-life version ranges (version read from the
file URL; cited advisory). Site: one TLS handshake to read the certificate
(expiry, issuer, protocol) and one request to `http://host/` to check the
redirect to HTTPS — both through the network guard. No probing, fuzzing or
"secure" verdict.

**Technology detection.** ~60 signatures over response headers, cookie
names, the generator meta, script/stylesheet URLs and HTML markers
(`analysis/tech-signatures.js`). Each detection lists the signals that
matched, a version when one is visible, a confidence and the page count.

**Content.** Deterministic text statistics computed at crawl time
(`crawler/text-stats.js`): readability with Flesch Reading Ease for English
(heuristic syllables, marked approximate) and Ateşman for Turkish (exact
syllables); none for other languages. Average sentence length, long
sentences, walls of text, near-duplicates by 64-bit SimHash of word
3-shingles (≤ 3 bits; exact duplicates stay a technical finding), and
content whose own declared date is over three years old.

**UX and mobile.** Rules on every page (navigation present, link count,
autoplaying sound, viewport not `device-width`, site search on large sites)
and layout measured in Chrome at six viewports — 360×800, 390×844, 768×1024,
1024×768, 1366×768, 1920×1080 — on a sample (default 4 pages): horizontal
overflow with the elements causing it, share of visible text under 12 px on
phones, fixed overlays covering ≥ 30% of the phone screen, and sticky bars
taller than 25% of it. A JPEG screenshot is stored for every viewport
(`artifacts` table + files under `.data/artifacts/<scanId>/`) and cited by
the findings measured on it. API: `/api/scans/:id/artifacts/:artifactId`.

**Scoring v2.** Eight categories; rule-based ones (technical, SEO, security,
content, UX, mobile) deduct per distinct rule per page. Mobile is scored only
on pages measured at the six viewports. Health Index weights: technical 20%,
SEO 20%, performance 15%, accessibility 15%, security 10%, mobile 10%,
content 5%, UX 5% — over measured categories only. `missing-viewport` moved
from technical to mobile and `mixed-content` from technical to security.

**UI.** Scan page: eight category scores, technologies with signals and
confidence, TLS certificate line. 3D building panel and the interior page
report: eight score rings, the six-viewport screenshot strip with a
full-size view, and findings that cite a screenshot open it.

**Known limits.** Pages crawled before Phase 4 lack the new facts — content,
UX and technology are reported as unavailable until the site is scanned
again. Layout checks see the top of the page after load, once, on the
scanning machine; overlays that appear after ~1.5 s or on scroll aren't
seen. Readability formulas measure sentence and word length, not quality.
Technology detection only knows its signatures.
