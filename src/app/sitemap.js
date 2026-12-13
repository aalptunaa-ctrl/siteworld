/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { routes } from "@/config/routes";
import { demoWorlds } from "@/features/demo";
import { publicEnv } from "@/lib/env";

/**
 * Indexable pages only. Visitors' scan results (/scan/<id>, /world/scn_…)
 * are unlisted and never appear here.
 */
export default function sitemap() {
  const base = publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const url = (path) => `${base}${path === "/" ? "" : path}`;
  const homeLanguages = { languages: { en: url("/"), tr: url("/tr"), "x-default": url("/") } };

  return [
    { url: url("/"), changeFrequency: "weekly", priority: 1, alternates: homeLanguages },
    { url: url("/tr"), changeFrequency: "weekly", priority: 1, alternates: homeLanguages },
    { url: url(routes.scan), changeFrequency: "monthly", priority: 0.9 },
    { url: url(routes.explore), changeFrequency: "monthly", priority: 0.8 },
    ...demoWorlds.map((world) => ({
      url: url(routes.world(world.id)),
      changeFrequency: "monthly",
      priority: 0.6,
    })),
    { url: url(routes.story), changeFrequency: "monthly", priority: 0.6 },
    { url: url(routes.bot), changeFrequency: "yearly", priority: 0.4 },
    { url: url(routes.terms), changeFrequency: "yearly", priority: 0.2 },
    { url: url(routes.privacy), changeFrequency: "yearly", priority: 0.2 },
  ];
}
