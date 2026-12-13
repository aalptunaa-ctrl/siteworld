/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { StatusScreen } from "@/components/ui/status-screen";
import { qualityPresets } from "@/config/quality";
import { routes } from "@/config/routes";
import { useDeviceCapabilities } from "@/hooks/use-device-capabilities";
import { recommendQuality } from "@/lib/device/capabilities";
import { errorMessages, isAppError } from "@/lib/errors";
import { dataSourceFor } from "@/services/world-data-source";
import { useUiStore } from "@/stores/ui-store";
import { useWorldStore } from "@/stores/world-store";

import { WorldMap2D } from "./components/world-map-2d";
import { Enable3dHelp } from "./enable-3d/enable-3d-help";
import { WorldHud } from "./hud/world-hud";
import { WorldLabels } from "./labels/world-labels";
import { useWorldData, WorldDataProvider } from "./world-context";
import { useT } from "@/i18n/ui";

const WorldCanvas = dynamic(() => import("./components/world-canvas"), {
  ssr: false,
  loading: () => <GeneratingScreen label="Loading the 3D engine" />,
});

/** Full-screen world: loads data, picks 3D or 2D, and mounts the HUD. */
export function WorldExperience({ worldId }) {
  const t = useT();
  const openWorld = useWorldStore((s) => s.openWorld);
  useEffect(() => openWorld(worldId), [openWorld, worldId]);

  const layout = useUiStore((s) => s.layoutPreference);
  const query = useQuery({
    queryKey: ["world", worldId, layout],
    queryFn: () => dataSourceFor(worldId).loadWorld(worldId, { layout }),
    staleTime: Infinity,
    placeholderData: (previous) => previous,
  });
  // Switching layout regenerates the world; leave walk/interior views first.
  const exitWalk = useWorldStore((s) => s.exitWalk);
  useEffect(() => {
    if (useWorldStore.getState().viewMode === "walk") exitWalk();
  }, [layout, exitWalk]);

  if (query.isPending) return <GeneratingScreen label="Generating world" />;
  if (query.isError) {
    return (
      <StatusScreen
        className="min-h-dvh"
        visual={<TriangleAlert aria-hidden="true" className="size-10 text-warning" />}
        title={t("This world couldn't be generated")}
        description={<p>{isAppError(query.error) ? query.error.message : errorMessages.internal_error}</p>}
        actions={
          <>
            <Button onClick={() => query.refetch()}>{t("Try again")}</Button>
            <Button asChild variant="secondary">
              <Link href={routes.scan}>{t("Back to scans")}</Link>
            </Button>
          </>
        }
      />
    );
  }

  return (
    <WorldDataProvider data={query.data}>
      <WorldView />
    </WorldDataProvider>
  );
}

function WorldView() {
  const lookup = useWorldData();
  const capabilities = useDeviceCapabilities();
  const override = useUiStore((s) => s.qualityOverride);
  const escape = useWorldStore((s) => s.escape);
  const startWalk = useWorldStore((s) => s.startWalk);
  const exitWalk = useWorldStore((s) => s.exitWalk);
  const exitInteriorStore = useWorldStore((s) => s.exitInterior);
  const searchRef = useRef(null);

  /** Walk from a page's door (looking at it), or from the plaza. */
  const onStartWalk = useCallback(
    (pageId) => {
      const target = pageId ?? lookup.graph.rootPageId;
      startWalk(lookup.spawnAtDoor(target, pageId ? "house" : "street"));
    },
    [lookup, startWalk],
  );

  /** Leave a house: out of its front door onto the street, facing the street. */
  const onExitInterior = useCallback(() => {
    const pageId = useWorldStore.getState().interiorPageId;
    exitInteriorStore(pageId ? lookup.spawnAtDoor(pageId, "street") : null);
  }, [lookup, exitInteriorStore]);

  useEffect(() => {
    const onKey = (event) => {
      const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea, select");
      if (typing) return;
      if (event.key === "Escape") {
        if (escape()) return;
        const mode = useWorldStore.getState().viewMode;
        if (mode === "interior") onExitInterior();
        else if (mode === "walk") exitWalk();
      }
      if (event.key === "/" && useWorldStore.getState().viewMode === "orbit") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [escape, exitWalk, onExitInterior]);

  if (!capabilities) return <GeneratingScreen label="Checking your device" />;

  const recommended = recommendQuality(capabilities);
  const unsupported = recommended === "unsupported";
  const preset = qualityPresets[override ?? (unsupported ? "low" : recommended)];

  return (
    <div className="fixed inset-0 overflow-hidden bg-night-950">
      <h2 className="sr-only">
        Interactive 3D city. Use the search box to find and inspect pages with the keyboard.
      </h2>
      {unsupported ? (
        <>
          <WorldMap2D />
          <Enable3dHelp reason="off" />
        </>
      ) : (
        <WorldCanvas
          preset={preset}
          className="size-full"
          fallback={
            <>
              <WorldMap2D />
              <Enable3dHelp reason="failed" />
            </>
          }
        />
      )}
      {!unsupported && capabilities.isSoftwareRenderer ? <Enable3dHelp reason="slow" /> : null}
      {unsupported ? null : <WorldLabels />}
      <WorldHud
        searchRef={searchRef}
        recommended={recommended}
        is3d={!unsupported}
        onStartWalk={onStartWalk}
        onExitInterior={onExitInterior}
      />
    </div>
  );
}

function GeneratingScreen({ label }) {
  const t = useT();
  return (
    <div className="bg-blueprint fixed inset-0 flex flex-col items-center justify-center gap-4">
      <Spinner label={t(label)} />
      <p className="text-sm text-ink-400">{t(label)}…</p>
    </div>
  );
}
