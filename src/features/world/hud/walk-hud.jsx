/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  DoorOpen,
  Eye,
  MapPin,
  PersonStanding,
  X,
} from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useWorldStore } from "@/stores/world-store";

import { pageTypeLabels } from "../labels.js";
import { resetWalkInput, walkInput } from "../walk-input.js";
import { useWorldData } from "../world-context";
import { useT } from "@/i18n/ui";

import { AmbienceToggle } from "./ambience-toggle";

/** Overlay for street-level walking: location, door prompt, controls. */
export function WalkHud() {
  const t = useT();
  const lookup = useWorldData();
  const street = useWorldStore((s) => s.currentStreet);
  const doorPageId = useWorldStore((s) => s.nearDoorPageId);
  const enter = useWorldStore((s) => s.enterInterior);
  const exitWalk = useWorldStore((s) => s.exitWalk);
  const third = useWorldStore((s) => s.walkView === "third");
  const toggleView = useWorldStore((s) => s.toggleWalkView);
  const touch = useMediaQuery("(pointer: coarse)");
  const door = doorPageId ? lookup.nodeById.get(doorPageId) : null;

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-20 flex justify-center px-2 sm:top-4">
        <div className="glass pointer-events-auto flex items-center gap-3 rounded-sm border border-line-strong py-1.5 pr-1.5 pl-3 shadow-md">
          <MapPin aria-hidden="true" className="size-4 text-cyan-400" />
          <p className="text-sm text-ink-50" aria-live="polite">
            {street ?? t("Off the street")}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleView}
            aria-pressed={!third}
            title={third ? t("Switch to eye level (V)") : t("See your walker from behind (V)")}
          >
            {third ? <Eye aria-hidden="true" /> : <PersonStanding aria-hidden="true" />}
            {third ? t("Eye level") : t("Behind")}
          </Button>
          <AmbienceToggle />
          <Button variant="secondary" size="sm" onClick={exitWalk}>
            <X aria-hidden="true" />
            {t("Stop walking")}
          </Button>
        </div>
      </div>

      {door ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-28 flex justify-center px-4 sm:bottom-24">
          <div className="glass-strong pointer-events-auto flex max-w-md items-center gap-3 rounded-md border border-[#ffd59a]/40 p-3 shadow-lg">
            <DoorOpen aria-hidden="true" className="size-6 shrink-0 text-[#ffd59a]" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink-50">{door.title ?? door.url}</p>
              <p className="text-xs text-ink-400">
                {t(pageTypeLabels[door.pageType])} ·{" "}
                {t("{n} rooms inside", { n: door.sections.filter((s) => s.kind === "content").length })}
              </p>
            </div>
            <Button size="sm" onClick={() => enter(door.id)}>
              {t("Go inside")}
              {touch ? null : (
                <kbd className="ml-1 rounded-xs border border-white/30 px-1 font-mono text-[10px]">E</kbd>
              )}
            </Button>
          </div>
        </div>
      ) : null}

      {touch ? (
        <TouchPad />
      ) : (
        <p className="glass pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-sm border border-line px-3 py-1.5 text-[11px] whitespace-nowrap text-ink-400">
          {t(
            "W/S or ↑/↓ walk · A/D sidestep · ←/→ turn · drag to look · Shift run · V view · E enter · Esc stop",
          )}
        </p>
      )}
    </>
  );
}

/** On-screen pad for phones and tablets; drag on the scene to look around. */
function TouchPad() {
  const t = useT();
  useEffect(() => resetWalkInput, []);
  const hold = (key, value) => ({
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      walkInput[key] = value;
    },
    onPointerUp: () => (walkInput[key] = 0),
    onPointerCancel: () => (walkInput[key] = 0),
  });
  const btn =
    "glass flex size-14 items-center justify-center rounded-md border border-line-strong text-ink-50 active:bg-electric-500/40 touch-none select-none";
  return (
    <div
      className="pointer-events-auto absolute bottom-6 left-4 grid grid-cols-3 gap-1.5"
      aria-label={t("Walk controls")}
    >
      <span />
      <button type="button" aria-label={t("Walk forward")} className={btn} {...hold("forward", 1)}>
        <ArrowUp />
      </button>
      <span />
      <button type="button" aria-label={t("Turn left")} className={btn} {...hold("turn", 1)}>
        <ArrowLeft />
      </button>
      <button type="button" aria-label={t("Walk back")} className={btn} {...hold("forward", -1)}>
        <ArrowDown />
      </button>
      <button type="button" aria-label={t("Turn right")} className={btn} {...hold("turn", -1)}>
        <ArrowRight />
      </button>
    </div>
  );
}
