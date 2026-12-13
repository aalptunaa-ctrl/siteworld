/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { ArrowRight, FlaskConical } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { routes } from "@/config/routes";
import { demoWorlds } from "@/features/demo";
import { buildWebsiteGraph } from "@/features/world/graph/build-graph.js";
import { districtColor } from "@/features/world/graph/classify.js";
import { T } from "@/i18n/t";

export const metadata = {
  title: "Demo worlds",
  description:
    "Explore two fictional sample websites, an outdoor store and a docs site, as interactive 3D cities. No scan or account needed.",
  alternates: { canonical: "/explore" },
};

/** Summary stats are computed from the same fixtures the worlds use. */
async function loadSummaries() {
  return Promise.all(
    demoWorlds.map(async (entry) => {
      const graph = buildWebsiteGraph(await entry.load());
      return {
        ...entry,
        pages: graph.nodes.length,
        links: graph.edges.length,
        broken: graph.edges.filter((e) => e.isBroken).length,
        districts: graph.districts,
      };
    }),
  );
}

export default async function ExplorePage() {
  const worlds = await loadSummaries();
  return (
    <div className="bg-blueprint flex-1">
      <Container className="py-16 sm:py-24">
        <Badge tone="accent" className="mb-4">
          <FlaskConical aria-hidden="true" />
          <T>Demo data</T>
        </Badge>
        <h1 className="text-3xl sm:text-4xl">
          <T>Demo worlds</T>
        </h1>
        <p className="mt-3 max-w-2xl text-ink-200">
          <T>
            These cities are generated from fictional websites so you can explore SiteWorld without scanning
            anything. Their pages, links and findings are sample data — every screen labels them as demo.
          </T>
        </p>
        <ul className="mt-10 grid gap-5 md:grid-cols-2">
          {worlds.map((w) => (
            <li key={w.id}>
              <Link
                href={routes.world(w.id)}
                className="group flex h-full flex-col rounded-lg border border-line bg-night-850/80 p-6 shadow-md transition-[border-color,box-shadow] hover:border-electric-400/60 hover:shadow-glow"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-2xl">{w.name}</h2>
                    <p className="mt-1 font-mono text-xs text-cyan-300">{w.hostname}</p>
                  </div>
                  <ArrowRight
                    aria-hidden="true"
                    className="mt-1 size-5 text-ink-400 transition-transform group-hover:translate-x-1 group-hover:text-ink-50"
                  />
                </div>
                <p className="mt-3 flex-1 text-sm text-ink-200">
                  <T>{w.summary}</T>
                </p>
                <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-center">
                  <Stat label="Pages" value={w.pages} />
                  <Stat label="Internal links" value={w.links} />
                  <Stat label="Broken" value={w.broken} />
                </dl>
                <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Districts">
                  {w.districts.map((d) => (
                    <span
                      key={d.id}
                      className="inline-flex items-center gap-1.5 rounded-xs border border-line px-2 py-0.5 text-xs text-ink-200"
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{ background: districtColor(d.colorKey) }}
                      />
                      <T>{d.name.replace(" District", "")}</T>
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-[11px] tracking-wider text-ink-400 uppercase">
        <T>{label}</T>
      </dt>
      <dd className="tabular font-mono text-lg text-ink-50">{value}</dd>
    </div>
  );
}
