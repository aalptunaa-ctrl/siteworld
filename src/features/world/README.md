# features/world

The 3D world: everything between a site snapshot and pixels.

| Folder / file               | Owns                                                                                      | May import                                                        |
| --------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `graph/`                    | URL normalization, classification, BFS depth, weighted PageRank, orphans → `WebsiteGraph` | `types/`, `config/`, `features/analysis/` — no React, no Three.js |
| `engine/`                   | Deterministic world generation: buildings, organic layout, roads → `GeneratedWorld`       | `graph/`, `types/` — no React, no Three.js                        |
| `encoding.js`, `filters.js` | Mode colors, search, filters — shared by 3D scene, 2D map and legend                      | pure                                                              |
| `components/`               | React Three Fiber scene, custom shaders, 2D fallback map                                  | engine output, `stores/`                                          |
| `hud/`                      | DOM panels over the scene: search, modes, filters, details, legend, camera controls       | `components/ui`, `stores/`                                        |

Rules

- `graph/` and `engine/` are plain JavaScript modules with no DOM access, so they run in Node tests and can move to a Web Worker.
- Rendering never computes layout; it renders a `GeneratedWorld`.
- Three.js loads client-side only (`next/dynamic` with `ssr: false`).
- The same graph + seed always produces the same world (`engine.test.js` checks it).
