/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Component, useState } from "react";

import { palette } from "@/config/theme";
import { useWorldStore } from "@/stores/world-store";

import { useWorldData, WorldDataProvider } from "../world-context";

import { overviewPose } from "./camera-rig";
import { SKY } from "./environment";
import { WorldScene } from "./world-scene";

/**
 * The WebGL canvas. Loaded with `next/dynamic({ ssr: false })` so Three.js
 * never runs on the server. If WebGL fails at runtime (context creation,
 * shader compile), the error boundary swaps in the caller's 2D fallback.
 *
 * R3F renders in its own reconciler, so world data is re-provided inside.
 */
export default function WorldCanvas({ variant = "full", preset, fallback = null, className, day = false }) {
  const data = useWorldData();
  const clearSelection = useWorldStore((s) => s.clearSelection);
  const hover = useWorldStore((s) => s.hoverBuilding);
  const interior = useWorldStore((s) => s.viewMode === "interior") && variant !== "hero";
  const [dpr, setDpr] = useState(preset.maxPixelRatio);
  const radius = Math.max(24, data.world.bounds.radius);
  const pose = overviewPose(radius, undefined, data.world.bounds.max[1]);
  const hero = variant === "hero";

  return (
    <CanvasErrorBoundary fallback={fallback}>
      <Canvas
        className={className}
        flat
        dpr={[1, dpr]}
        gl={{ antialias: preset.antialias, powerPreference: "high-performance", alpha: false }}
        camera={{ fov: 42, near: 0.5, far: radius * 14, position: pose.position }}
        onPointerMissed={hero || interior ? undefined : () => clearSelection()}
        onPointerLeave={hero ? undefined : () => hover(null)}
        style={hero ? { pointerEvents: "none" } : { touchAction: "none" }}
        aria-hidden={hero ? true : undefined}
      >
        <color attach="background" args={[hero && day ? SKY.day.background : palette.night950]} />
        {interior ? null : (
          <fog
            attach="fog"
            args={
              hero && day
                ? [SKY.day.fog, radius * 1.6, radius * 6]
                : data.world.layout === "metropolis"
                  ? ["#0c0f2c", radius * 1.3, radius * 6]
                  : [palette.night950, radius * 1.6, radius * 5]
            }
          />
        )}
        <PerformanceMonitor
          onDecline={() => setDpr((d) => Math.max(1, d - 0.5))}
          onIncline={() => setDpr((d) => Math.min(preset.maxPixelRatio, d + 0.25))}
        />
        <WorldDataBridge data={data}>
          <WorldScene variant={variant} preset={preset} heroDay={hero && day} />
        </WorldDataBridge>
      </Canvas>
    </CanvasErrorBoundary>
  );
}

/** Re-provide the already-computed lookup inside the R3F tree. */
function WorldDataBridge({ data, children }) {
  return <WorldDataProvider lookup={data}>{children}</WorldDataProvider>;
}

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("3D view failed; showing the 2D map instead.", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
