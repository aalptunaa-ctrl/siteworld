/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Registry of demo worlds. Fixtures load lazily so a demo's data is only
 * downloaded when that world is opened.
 */
export const demoWorlds = [
  {
    id: "halden-outdoor",
    name: "Halden Outdoor",
    hostname: "halden-outdoor.example",
    summary:
      "An outdoor-gear store: catalog, journal, care manuals and a help center — with a few broken links to find.",
    load: () => import("./fixtures/halden-outdoor.js").then((m) => m.haldenOutdoor),
  },
  {
    id: "quill-docs",
    name: "Quill",
    hostname: "quill.example",
    summary: "A small open-source library site: 16 pages of docs, API reference and blog posts.",
    load: () => import("./fixtures/quill-docs.js").then((m) => m.quillDocs),
  },
];

export const defaultDemoWorldId = demoWorlds[0].id;

export function getDemoWorld(id) {
  return demoWorlds.find((world) => world.id === id) ?? null;
}
