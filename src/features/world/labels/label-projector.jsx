/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";

import { labelAnchors } from "./label-registry.js";

/** Projects registered label anchors to screen space every frame. */
export function LabelProjector() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const v = useMemo(() => new THREE.Vector3(), []);
  const cam = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    camera.getWorldPosition(cam);
    for (const anchor of labelAnchors.values()) {
      v.set(anchor.position[0], anchor.position[1], anchor.position[2]);
      const distance = v.distanceTo(cam);
      v.project(camera);
      const visible = v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      if (!visible) {
        if (anchor.el.style.visibility !== "hidden") anchor.el.style.visibility = "hidden";
        continue;
      }
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      const scale = anchor.scaleWithDistance
        ? Math.max(0.45, Math.min(1.2, anchor.scaleWithDistance / distance))
        : 1;
      anchor.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      anchor.el.style.zIndex = String(Math.round((1 - v.z) * 1000));
      if (anchor.el.style.visibility !== "visible") anchor.el.style.visibility = "visible";
    }
  });

  return null;
}
