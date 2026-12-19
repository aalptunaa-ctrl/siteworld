/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/ui";
import { useUiStore } from "@/stores/ui-store";

import { createAmbience } from "../ambience.js";

/** Turns the city ambience (wind, birds by day, crickets by night) on and off. Off by default. */
export function AmbienceToggle({ className }) {
  const t = useT();
  const on = useUiStore((s) => s.ambience);
  const toggle = useUiStore((s) => s.toggleAmbience);
  const label = on ? t("Turn city sounds off") : t("Turn city sounds on");
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={toggle}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={className}
    >
      {on ? <Volume2 /> : <VolumeX />}
    </Button>
  );
}

/** Plays the ambience while it is on; follows day and night. Renders nothing. */
export function AmbiencePlayer() {
  const on = useUiStore((s) => s.ambience);
  const isDay = useUiStore((s) => s.isDay);
  const engine = useRef(null);

  useEffect(() => {
    if (!on) {
      engine.current?.stop();
      return;
    }
    engine.current ??= createAmbience();
    engine.current?.setDay(useUiStore.getState().isDay);
    engine.current?.start();
  }, [on]);

  useEffect(() => {
    engine.current?.setDay(isDay);
  }, [isDay]);

  useEffect(
    () => () => {
      engine.current?.close();
      engine.current = null;
    },
    [],
  );
  return null;
}
