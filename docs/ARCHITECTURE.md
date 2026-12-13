# SiteWorld — Architecture

SiteWorld turns a website's pages, links and health into an explorable 3D city.
This document records the structure and the decisions behind it. It is updated
at the end of each development phase.

## Stack

| Concern    | Choice                                                | Why                                                               |
| ---------- | ----------------------------------------------------- | ----------------------------------------------------------------- |
| Framework  | Next.js 16 (App Router, Turbopack)                    | Server + client in one app; route handlers for the backend        |
| Language   | JavaScript (ES modules), JSDoc typedefs               | Project requirement: no TypeScript. Zod validates at runtime      |
| 3D         | three, @react-three/fiber, @react-three/drei          | Declarative scene; custom GLSL shaders for instanced rendering    |
| State      | Zustand (client), TanStack Query (data loading)       | Fine-grained subscriptions keep 3D updates off the site chrome    |
| Styling    | Tailwind CSS 4 + design tokens, shadcn/ui conventions | Token-driven; shadcn components can be added without restyling    |
| Motion     | Framer Motion (UI), GSAP (camera)                     | Each used where it is strongest                                   |
| Validation | Zod 4                                                 | Env, API responses, URL input; later request bodies and AI output |
| Tests      | Vitest                                                | Engine, graph, rules and stores are pure and run in Node          |
| Fonts      | Fontsource (self-hosted)                              | No network dependency at build time; latin-ext covers Turkish     |

Server side: `node:sqlite` (built in), `undici` (guarded HTTP), `cheerio` (HTML),
`playwright-core` with the installed Chrome (JS rendering). See
`docs/INTELLIGENCE_PLAN.md` for the backend design. Not installed yet:
PostgreSQL/Redis (adapters ready), Lighthouse, AI SDKs.

## Directory layout

```
src/
  app/
    (en)/                   Root layout, <html lang="en">; error, loading, not-found
      (site)/               Pages with header + footer: /, /explore, /scan
      (world)/world/[id]/   Full-screen world (no site chrome)
    (tr)/tr/                Turkish landing, its own root layout (<html lang="tr">)
    global-error.jsx, global-not-found.jsx
  components/               Design-system primitives, layout, providers
  features/
    analysis/rules.js       Deterministic health rules → issues + health status
    demo/                   Demo fixtures (Halden Outdoor, Quill) + registry
    landing/                Landing sections and the hero city
    scan/                   URL validation, URL form, /scan status screen
    world/
      graph/                URL normalization, classification, algorithms, graph builder
      engine/               Buildings, layout, roads, generateWorld()
      components/           R3F scene, shaders, 2D fallback map
      hud/                  Search, modes, filters, detail/district panels, legend
  hooks/                    Media queries, device capabilities
  lib/                      Errors, env, utils, device capability detection
  services/                 API client, world data source (demo now, scan later)
  stores/                   ui-store, world-store
  types/                    Domain vocabulary: enums + JSDoc typedefs
  config/                   Routes, site, feature flags, theme, quality presets
  styles/tokens.css         Design tokens (single source of truth)
```

## Data flow

```
demo fixture / (later) crawler
        │  SiteSnapshot: pages, links, issues        (types/website.js)
        ▼
buildWebsiteGraph ── WebsiteGraph ──▶ generateWorld ── GeneratedWorld ──▶ R3F scene / 2D map
(world/graph)        (types/graph.js)  (world/engine)    (types/world.js)
```

- The world screens depend only on `services/world-data-source.js`
  (`loadWorld(id) → { source, meta, graph, world }`). The scan phase adds a
  second implementation with the same shape.
- Every entity carries `source: "demo" | "scan"`; `DataSourceBadge` shows it.
- Metrics are `Measured` values (`measured` / `estimated` / `unavailable`), so
  missing data is never rendered as a score.

## World generation

1. **Graph** — URLs are normalized (lowercase host, no fragment, no trailing
   slash, tracking parameters dropped, other parameters kept and sorted).
   Duplicate URLs merge; self-links and repeated edges drop. BFS from the root
   gives depth and the navigation tree; weighted PageRank (menu 0.3, footer
   0.15, content 1) gives raw importance, log-scaled and blended with depth and
   inbound links into a 0–1 score. Page sections (header / H2 sections /
   footer) are attached to each node with their links resolved.
2. **Classification** — first path segment → district; page type from district,
   depth and whether other URLs live below it. Unrecognized sections go to
   "Other Pages" and are flagged as fallback, not guessed.
3. **Layouts** (`generateWorld(graph, { layout })`):
   - `street` (default, `engine/street-layout.js`): town hall on a central
     plaza; main-district pages ring the plaza; each other district is an avenue;
     pages with children get a side street. Streets follow the URL hierarchy.
     Lots and side-street corridors are reserved along each street, so houses
     can't overlap; avenues are pushed outward until clear of the plaza and of
     each other (oriented-rectangle tests in `engine/geometry.js`).
   - `metropolis` (`engine/metro-layout.js`): Manhattan-style block grid; the
     homepage tower stands alone on the central block, districts own angular
     sectors of the grid ring by ring (contiguous neighbourhoods, important pages
     downtown), four lots per block, unused blocks become parks, links are routed
     along the grid. Towers come from `engine/towers.js`. This is the default.
     Orphan and unreachable pages stand on an island across a canal with its
     own streets; a one-way bridge appears only when island pages link into the
     city. The (at most four) streets that carry the most navigation-menu links,
     routed along the grid, become boulevards.
   - `organic` (`engine/layout.js`): golden-angle clusters per district.
4. **Houses** (`engine/houses.js`) — page type → house type (town hall, section
   hall, shop, townhouse, library, service center, pavilion, kiosk, cottage;
   error pages are ruins). Floors ← importance, frontage ← word count, lit
   windows ← content density, dark = orphan. Built from box and gable-roof
   blocks with roles (walls, roof, door, awning).
5. **Roads** — BFS-tree links are routed along the street network door to door
   (`engine/street-routes.js`); other in-content links are elevated arcs.
   Site-wide menu/footer links are counted but not drawn individually.
6. **Interiors** (`engine/interior.js`) — entrance hall (header), one room per
   content section along a hallway (length ← words), back room (footer). Each
   linked page is a door on that room's walls; overflow is counted and listed.
   Shelves = text, frames = images.

7. **City intelligence** (`engine/city-intel.js`, every layout) — transit hubs
   (pages with the most incoming links, ≥ 3 and ≥ the 90th percentile),
   improvement opportunities (reachable pages with fixable findings, ranked by
   severity × importance; broken pages are excluded — they are already
   construction sites), the underground layer (pile depth = HTML size, colour =
   measured server response, service lines to an origin core listing the
   detected server stack) and flows: link-direction pulses, or measured traffic
   only when `snapshot.traffic` comes from a connected analytics source.
   Missing traffic is never simulated.

Seeded randomness only; the same graph and seed always produce the same world.

## Rendering

- Buildings are instanced per **spatial chunk** (`chunkBuildings`: grid cells
  of ~120 buildings; one chunk for small sites), so off-screen chunks are
  frustum-culled and raycasts only test chunks under the pointer. Large cities
  **stream in** a few chunks per frame from the landmark outward (HUD shows
  progress). One ribbon mesh for every road, instanced meshes for shadows,
  hubs, scaffolding, piles, barriers and flow packets.
- **Level of detail** in the building shader: detail blocks (masts, signs,
  doors, small roof parts) collapse beyond a distance unless highlighted, and
  window grids blend into an average façade tone further out.
- **Day/night and the underground view** are shared uniforms (`uDay`,
  `uGhost` in `components/environment.jsx`) eased every frame; the controller
  also lerps background and fog. The underground layer makes the ground and
  buildings see-through instead of moving the camera below ground.
- Lighting is computed in custom shaders (no shadow maps). Windows are
  procedural; per-instance attributes carry color, seed and emphasis.
- Hover/selection/filter emphasis is derived once (`use-interaction-state.js`)
  and written into instanced attributes and a small per-road data texture.
- The minimap (`hud/minimap.jsx`) draws the city on a 2D canvas and the camera
  from `components/camera-state.js` (written by the active camera controller
  each frame, read on the overlay's animation frame — no React state).
- Camera commands (focus building/district/point, fit, reset, zoom) go through the
  world store; `CameraRig` animates them with GSAP and clamps the orbit target.
- World labels (district signs, hover card, room and door labels) are plain
  DOM elements in the main React tree; `LabelProjector` positions them every
  frame. (drei `Html` was dropped: each label is a separate React root, and
  unmounting many during a scene switch raced React's commit.)
- Walk mode (`components/walk-controls.jsx`) moves a first-person camera with
  collisions against house footprints; touch input comes from `walk-input.js`.
- Quality presets come from `recommendQuality()`; three.js needs WebGL 2, so
  WebGL 1 or a failed context falls back to the SVG 2D map.

## Building interiors (page content)

Opt-in from the building panel ("Explore page"); the city stays the default.

1. **Extraction, on demand** (`server/content/`): `POST /api/scans/:id/pages/:pageId/content`
   queues a `page.content` job. It opens the page in the guarded browser,
   scrolls it so lazy content renders, and runs `content-script.js` in the
   rendered DOM: header/footer landmarks, main blocks (unwrapping wrappers,
   splitting side-by-side columns, splitting long articles at H2s), section
   types (hero, products, pricing, cards, article, gallery, stats,
   testimonials, faq, contact/form, video, table, cta), items in reading order
   (headings, paragraphs, lists, quotes, images with alt and size, cards with
   title/price/image/link, stats, FAQ answers, form fields with validation,
   videos, tables, links/buttons) and the theme from computed styles (colours,
   fonts, button style, logo). Finding selectors are resolved in the same DOM,
   so markers point at their element. Each section gets a screenshot. The
   model is cached in `page_contents` and cleared when the scan is re-analysed.
2. **Floor plan** (`engine/floor-plan.js`, pure): entrance floor = navigation
   - hero, one floor per meaningful section (generic short blocks merge, at
     most 12 floors), footer last; rooms by content grouping (six products per
     showroom, article chapters at sub-headings, eight FAQs per room); every
     item becomes a placed display (wall panel, frame, pedestal, kiosk, door).
     Demo pages and pages not yet extracted get a structure-only plan with the
     crawler's counts — never invented text.
3. **Rendering** (`explorer/`): only the active floor is built in detail
   (canvas-texture text in the page's font and colours, images through the
   same-origin media route — it serves only URLs in that page's model, via the
   SSRF guard); other floors are slabs and a silhouette. Elevator (opens the
   floor selector), stairs, room focus, inspector with the full original
   content, content/analysis mode, "Back to city" restores the exact city
   camera pose.

## Languages and themes

- **Languages** (marketing pages): English at `/` (default), Turkish at `/tr`.
  Both are statically rendered from `src/i18n/dictionaries.js`, linked with
  hreflang alternates; header and footer pick the locale from the pathname.
  Product screens (scan, city) follow the visitor's language: landing pages set
  it from their URL, a switch in the header and the city HUD changes it in
  place, and it is stored on `<html data-locale>` (set before paint) and in
  localStorage. UI strings use `t("English text")` (`i18n/ui.js`) with the
  Turkish table in `i18n/ui-tr.js`; findings are stored in English and
  translated at display time by rule id (`i18n/rules-tr.js`: 88 SiteWorld
  rules, 100 axe-core rules — axe has no Turkish locale). Evidence values
  (selectors, HTML, measurements) stay as measured. `i18n/i18n.test.js` fails
  when a new UI string or rule has no Turkish text.
- **Themes**: dark (default) and light, for content pages. Light values
  override the same `--sw-*` tokens under `html[data-theme="light"]`
  (`styles/tokens.css`); an inline script in `app/layout.jsx` applies the
  stored choice — or the OS preference — before first paint. The world route
  pins `data-theme="dark"` on its subtree (the city has its own day/night
  switch); the landing hero city renders in daylight in the light theme.

## Decisions

1. **JavaScript, not TypeScript.** Contracts live in JSDoc typedefs; runtime
   boundaries (env, API responses, URL input) are validated with Zod.
2. **Route groups.** `(site)` wraps content pages in header/footer; `(world)`
   gives the city the full viewport.
3. **Feature flags gate navigation** (`config/features.js`). Links appear only
   once their destination works.
4. **Tokens live in CSS**, mirrored in `config/theme.js` for Three.js; a test
   fails if they drift.
5. **Honest scanning screen.** `/scan` explains that the crawler isn't built
   and starts nothing, instead of simulating progress.
6. **React Compiler immutability lint is off for `features/world/components`
   only**, because R3F mutates Three.js objects by design.
7. **Cache Components** stays enabled. World pages are prerendered via
   `generateStaticParams`; unknown ids render the 404 page.

## Phase status

| Phase | Scope                                                           | Status      |
| ----- | --------------------------------------------------------------- | ----------- |
| 0     | Inspection, plan, JS conversion                                 | Done        |
| 1     | Landing, 3D city, interaction, demo worlds, modes, engine       | Done        |
| 2     | Radial/grid/network layouts, Web Worker generation, LOD         | Not started |
| 3     | Backend, database, secure crawler, scan queue, live events      | Not started |
| 4–6   | Real-data integration, intelligence layer, production hardening | Not started |
