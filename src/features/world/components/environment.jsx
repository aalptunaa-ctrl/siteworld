/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";

import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { useUiStore } from "@/stores/ui-store";

/**
 * Uniforms shared by every city material (the same objects are assigned to
 * each material, so one write updates them all):
 *
 * - uDay    0 = night, 1 = day (animated)
 * - uGhost  0 = normal, 1 = buildings and ground see-through (underground layer)
 */
export const envUniforms = {
  uDay: { value: 0 },
  uGhost: { value: 0 },
};

/** Attach the shared uniforms to a material created elsewhere. */
export function withEnv(material) {
  material.uniforms.uDay = envUniforms.uDay;
  material.uniforms.uGhost = envUniforms.uGhost;
  return material;
}

export const SKY = {
  night: { background: "#050816", fog: "#070b1d", metroFog: "#0c0f2c" },
  day: { background: "#b9cde3", fog: "#c6d6e8", metroFog: "#bfd1e6" },
};

/**
 * Eases day/night and the underground view, and keeps the scene background
 * and fog in step. Lives inside the Canvas.
 */
export function EnvironmentController({ metropolis }) {
  const timeOfDay = useUiStore((s) => s.timeOfDay);
  const underground = useUiStore((s) => s.layers.underground);
  const reducedMotion = usePrefersReducedMotion();
  const scene = useThree((s) => s.scene);
  const colors = useMemo(
    () => ({
      nightBg: new THREE.Color(SKY.night.background),
      dayBg: new THREE.Color(SKY.day.background),
      nightFog: new THREE.Color(metropolis ? SKY.night.metroFog : SKY.night.fog),
      dayFog: new THREE.Color(metropolis ? SKY.day.metroFog : SKY.day.fog),
    }),
    [metropolis],
  );

  useFrame((_, delta) => {
    const rate = reducedMotion ? 1 : Math.min(1, delta * 2.5);
    const day = timeOfDay === "day" ? 1 : 0;
    const ghost = underground ? 1 : 0;
    envUniforms.uDay.value += (day - envUniforms.uDay.value) * rate;
    envUniforms.uGhost.value += (ghost - envUniforms.uGhost.value) * rate;
    const t = envUniforms.uDay.value;
    if (scene.background?.isColor) scene.background.copy(colors.nightBg).lerp(colors.dayBg, t);
    if (scene.fog) scene.fog.color.copy(colors.nightFog).lerp(colors.dayFog, t);
  });
  return null;
}
