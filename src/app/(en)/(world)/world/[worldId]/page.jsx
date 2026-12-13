/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Spinner } from "@/components/ui/spinner";
import { demoWorlds, getDemoWorld } from "@/features/demo";
import { WorldExperience } from "@/features/world/world-experience";
import { isScanWorldId } from "@/services/scan-api.js";

/** Demo worlds are known at build time, so each world page is prerendered. */
export function generateStaticParams() {
  return demoWorlds.map((world) => ({ worldId: world.id }));
}

export async function generateMetadata({ params }) {
  const { worldId } = await params;
  if (isScanWorldId(worldId)) return { title: "Scanned website", robots: { index: false } };
  const world = getDemoWorld(worldId);
  if (!world) return { title: "World not found" };
  return {
    title: `${world.name} demo world`,
    description: `Explore ${world.hostname}, a fictional demo website, as an interactive 3D town. ${world.summary}`,
    alternates: { canonical: `/world/${encodeURIComponent(world.id)}` },
  };
}

/**
 * The route param is read inside Suspense so navigations can show the shell
 * instantly (Cache Components); the world itself loads on the client.
 */
export default function WorldPage({ params }) {
  return (
    <main id="main" className="flex-1">
      <Suspense
        fallback={
          <div className="bg-blueprint fixed inset-0 flex items-center justify-center">
            <Spinner label="Loading world" />
          </div>
        }
      >
        <WorldRoute params={params} />
      </Suspense>
    </main>
  );
}

async function WorldRoute({ params }) {
  const { worldId } = await params;
  if (!getDemoWorld(worldId) && !isScanWorldId(worldId)) notFound();
  return <WorldExperience worldId={worldId} />;
}
