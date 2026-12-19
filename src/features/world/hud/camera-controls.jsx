/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { qualityLevels } from "@/config/quality";
import { useUiStore } from "@/stores/ui-store";
import { useWorldStore } from "@/stores/world-store";
import { useT } from "@/i18n/ui";

import { AmbienceToggle } from "./ambience-toggle";

/** Zoom, fit and reset buttons plus the render-quality picker. */
export function CameraControls({ recommended, show3dControls = true }) {
  const t = useT();
  const zoom = useWorldStore((s) => s.zoom);
  const fitCity = useWorldStore((s) => s.fitCity);
  const resetCamera = useWorldStore((s) => s.resetCamera);
  const quality = useUiStore((s) => s.qualityOverride);
  const setQuality = useUiStore((s) => s.setQualityOverride);

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      {show3dControls ? (
        <div
          className="glass flex flex-col rounded-sm border border-line-strong p-1 shadow-md"
          role="toolbar"
          aria-label={t("Camera")}
        >
          <Button variant="ghost" size="icon-sm" onClick={() => zoom(0.7)} aria-label={t("Zoom in")}>
            <Plus />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => zoom(1.4)} aria-label={t("Zoom out")}>
            <Minus />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={fitCity} aria-label={t("Fit city in view")}>
            <Maximize2 />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={resetCamera} aria-label={t("Reset camera")}>
            <RotateCcw />
          </Button>
          <AmbienceToggle />
        </div>
      ) : null}
      {recommended && recommended !== "unsupported" ? (
        <label className="glass flex items-center gap-2 rounded-sm border border-line-strong px-2 py-1 text-[11px] text-ink-400">
          {t("Quality")}
          <select
            value={quality ?? "auto"}
            onChange={(e) => setQuality(e.target.value === "auto" ? null : e.target.value)}
            className="bg-transparent text-ink-50 capitalize outline-none"
          >
            <option value="auto" className="bg-night-900">
              {t("Auto ({level})", { level: t(recommended) })}
            </option>
            {qualityLevels.map((q) => (
              <option key={q} value={q} className="bg-night-900">
                {t(q)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}
