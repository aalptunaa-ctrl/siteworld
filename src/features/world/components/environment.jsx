/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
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

/** One full day–night cycle, in seconds. */
export const CYCLE_SECONDS = 240;

/**
 * Daylight (0–1) at `t` seconds into a cycle that starts at noon: long day
 * and night plateaus joined by a dusk and a dawn of about 20 seconds each.
 */
export function cycleDaylight(t) {
  const s = Math.cos(((t % CYCLE_SECONDS) / CYCLE_SECONDS) * Math.PI * 2);
  return Math.min(1, Math.max(0, 0.5 + s * 1.6));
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
  const clock = useRef(0);
  // Enter the cycle from where the light is now: noon by day, midnight by night.
  useEffect(() => {
    if (timeOfDay === "cycle") clock.current = envUniforms.uDay.value > 0.5 ? 0 : CYCLE_SECONDS / 2;
  }, [timeOfDay]);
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
    let day = timeOfDay === "day" ? 1 : 0;
    if (timeOfDay === "cycle") {
      if (!reducedMotion) clock.current += delta;
      day = cycleDaylight(clock.current);
      const isDay = envUniforms.uDay.value > 0.5;
      if (useUiStore.getState().isDay !== isDay) useUiStore.getState().setIsDay(isDay);
    }
    const ghost = underground ? 1 : 0;
    envUniforms.uDay.value += (day - envUniforms.uDay.value) * (timeOfDay === "cycle" ? 1 : rate);
    envUniforms.uGhost.value += (ghost - envUniforms.uGhost.value) * rate;
    const t = envUniforms.uDay.value;
    if (scene.background?.isColor) scene.background.copy(colors.nightBg).lerp(colors.dayBg, t);
    if (scene.fog) scene.fog.color.copy(colors.nightFog).lerp(colors.dayFog, t);
  });
  return null;
}
