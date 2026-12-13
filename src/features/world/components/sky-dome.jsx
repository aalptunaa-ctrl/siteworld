/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { withEnv } from "./environment";

/**
 * Sky for the metropolis. Night: deep navy zenith, a warm-violet glow of
 * city light along the horizon and sparse stars; day: clear blue. Decorative only.
 */
export function SkyDome({ radius }) {
  const material = useMemo(
    () =>
      withEnv(
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          uniforms: {
            uZenith: { value: new THREE.Color("#03050f") },
            uMid: { value: new THREE.Color("#0b1030") },
            uGlow: { value: new THREE.Color("#4a2a6e") },
            uGlow2: { value: new THREE.Color("#1d4e7a") },
            uDay: { value: 0 },
            uGhost: { value: 0 },
          },
          vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
          fragmentShader: /* glsl */ `
          uniform vec3 uZenith;
          uniform vec3 uMid;
          uniform vec3 uGlow;
          uniform vec3 uGlow2;
          uniform float uDay;
          varying vec3 vDir;
          float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          void main() {
            float h = clamp(vDir.y, -0.2, 1.0);
            vec3 col = mix(uMid, uZenith, smoothstep(0.05, 0.6, h));
            float horizon = exp(-abs(h) * 9.0);
            float side = 0.5 + 0.5 * sin(atan(vDir.z, vDir.x) * 2.0);
            col += mix(uGlow2, uGlow, side) * horizon * 0.9;
            vec3 cell = floor(vDir * 420.0);
            float star = step(0.9965, hash(cell)) * smoothstep(0.15, 0.5, h);
            col += vec3(star * 0.7);
            // Daylight: pale horizon to clear blue zenith.
            vec3 day = mix(vec3(0.80, 0.86, 0.92), vec3(0.36, 0.56, 0.82), smoothstep(0.0, 0.7, h));
            col = mix(col, day, uDay);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
        }),
      ),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh material={material} raycast={() => null} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[radius, 48, 24]} />
    </mesh>
  );
}
