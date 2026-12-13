/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useUiStore } from "@/stores/ui-store";
import { useWorldStore } from "@/stores/world-store";

import { LabelProjector } from "../labels/label-projector";
import { isStreetLayout, useWorldData } from "../world-context";

import { Buildings } from "./buildings";
import { CameraRig } from "./camera-rig";
import {
  ConstructionSites,
  FlowPackets,
  Outskirts,
  RoadBarriers,
  SiteBillboards,
  TransitHubs,
  Underground,
} from "./city-layers";
import { Beacons, CityGround, ContactShadows, Districts, Particles } from "./city-ground";
import { EnvironmentController, envUniforms } from "./environment";
import { BuildingInterior } from "../explorer/building-interior";
import { Roads } from "./roads";
import { SkyDome } from "./sky-dome";
import { Streets } from "./streets";
import { WalkControls } from "./walk-controls";

/**
 * The city — or, in interior view, the inside of one page's house.
 * Lighting for the city is baked into its custom materials, so it needs no
 * light objects or shadow maps; the interior uses standard lights.
 */
export function WorldScene({ variant = "full", preset, heroDay = false }) {
  const { world } = useWorldData();
  const viewMode = useWorldStore((s) => s.viewMode);
  const layers = useUiStore((s) => s.layers);
  const day = useUiStore((s) => s.timeOfDay === "day");
  const hero = variant === "hero";
  const view = hero ? "orbit" : viewMode;
  // The landing hero is a plain preview; data layers belong to the explorer.
  const show = hero ? {} : layers;
  if (hero) {
    // Shared uniforms may hold the explorer's day/underground state.
    envUniforms.uDay.value = heroDay ? 1 : 0;
    envUniforms.uGhost.value = 0;
  }

  if (view === "interior") {
    return (
      <>
        <BuildingInterior />
        <LabelProjector />
      </>
    );
  }

  const street = isStreetLayout(world.layout);
  return (
    <>
      {view === "walk" ? <WalkControls /> : <CameraRig variant={variant} />}
      {hero ? null : <EnvironmentController metropolis={world.layout === "metropolis"} />}
      {world.layout === "metropolis" ? <SkyDome radius={Math.max(400, world.bounds.radius * 9)} /> : null}
      <CityGround />
      {street ? <Streets /> : null}
      <Outskirts />
      <Districts />
      <ContactShadows />
      {hero || show.roads ? <Roads /> : null}
      {hero || show.roads ? <RoadBarriers /> : null}
      <Buildings key={world.id} interactive={!hero} windows={preset.windows} progressive={!hero} />
      {show.hubs ? <TransitHubs /> : null}
      {show.billboards ? <SiteBillboards /> : null}
      {show.opportunities ? <ConstructionSites /> : null}
      {show.underground ? <Underground /> : null}
      {show.pulses ? <FlowPackets kind="pulses" /> : null}
      {show.traffic && world.hasTraffic ? <FlowPackets kind="traffic" /> : null}
      <Beacons />
      {day || heroDay ? null : (
        <Particles count={hero ? Math.round(preset.particleCount * 0.6) : preset.particleCount} />
      )}
      {hero ? null : <LabelProjector />}
    </>
  );
}
