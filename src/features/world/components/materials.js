/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import * as THREE from "three";

import { palette } from "@/config/theme";

/**
 * Custom shader materials for the city. Each draws a whole category of
 * objects (all building blocks, all roads, all footprint shadows) in a
 * single draw call; per-object state lives in instanced attributes or a
 * small data texture so hover and selection never rebuild geometry.
 */

const hashGlsl = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
`;

/**
 * Building blocks. Instanced attributes:
 * - aColor  (vec3)  body color for the current mode
 * - aInfo   (vec4)  x seed, y lit-window ratio, z draw windows (0/1), w rise delay (0–1)
 * - aState  (vec4)  x highlight (hover/selected/related), y dim, z selected, w detail block (LOD)
 *
 * Level of detail: detail blocks (roof parts, masts, signs, doors) collapse
 * beyond uDetailDistance unless highlighted, and window grids blend into an
 * average façade tone beyond uWindowFar — far towers cost a box each.
 * Shared environment uniforms (uDay, uGhost) are attached by `withEnv`.
 */
export function createBuildingMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uGrow: { value: 1 },
        uWindows: { value: 1 },
        uWindowGrid: { value: new THREE.Vector2(0.62, 0.78) },
        uGlass: { value: 0 },
        uSkyLow: { value: new THREE.Color("#1a1440") },
        uSkyHigh: { value: new THREE.Color("#3a2a78") },
        uLightDir: { value: new THREE.Vector3(0.45, 0.8, 0.35).normalize() },
        uWindowTint: { value: new THREE.Color("#ffe6bf") },
        uHighlight: { value: new THREE.Color(palette.cyan400) },
        uNight: { value: new THREE.Color(palette.night950) },
        uDetailDistance: { value: 260 },
        uWindowFar: { value: 340 },
        uDay: { value: 0 },
        uGhost: { value: 0 },
      },
    ]),
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec4 aInfo;
      attribute vec4 aState;
      uniform float uGrow;
      uniform float uDetailDistance;
      varying vec3 vColor;
      varying float vCamDist;
      flat varying vec4 vInfo;
      flat varying vec4 vState;
      varying vec3 vNormalW;
      varying vec3 vNormalL;
      varying vec3 vWorld;
      varying vec3 vLocal;
      varying vec3 vScale;
      #include <fog_pars_vertex>

      void main() {
        vec3 scale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec3 center = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float camDist = distance(cameraPosition, center);
        // LOD: drop small detail blocks far away (kept when highlighted).
        if (aState.w > 0.5 && aState.x < 0.5 && camDist > uDetailDistance) {
          gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
          return;
        }
        vCamDist = camDist;
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);

        // Rise from the ground: each building starts after its own delay.
        float g = clamp((uGrow - aInfo.w * 0.55) / 0.45, 0.0, 1.0);
        g = 1.0 - pow(1.0 - g, 3.0);
        world.y *= max(g, 0.001);

        vColor = aColor;
        vInfo = aInfo;
        vInfo.x = mod(aInfo.x, 97.0);
        vState = aState;
        vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vNormalL = normal;
        vWorld = world.xyz;
        vLocal = position * scale;
        vScale = scale;

        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindows;
      uniform vec2 uWindowGrid;
      uniform float uGlass;
      uniform vec3 uSkyLow;
      uniform vec3 uSkyHigh;
      uniform vec3 uLightDir;
      uniform vec3 uWindowTint;
      uniform vec3 uHighlight;
      uniform vec3 uNight;
      uniform float uWindowFar;
      uniform float uDay;
      uniform float uGhost;
      varying vec3 vColor;
      varying float vCamDist;
      flat varying vec4 vInfo;
      flat varying vec4 vState;
      varying vec3 vNormalW;
      varying vec3 vNormalL;
      varying vec3 vWorld;
      varying vec3 vLocal;
      varying vec3 vScale;
      #include <fog_pars_fragment>
      ${hashGlsl}

      void main() {
        vec3 n = normalize(vNormalW);
        vec3 viewDir = normalize(cameraPosition - vWorld);

        // Neon signs and bands (aInfo.z == 2): emissive, unlit, gently pulsing.
        if (vInfo.z > 1.5) {
          vec3 neon = vColor * (1.7 + 0.3 * sin(uTime * 2.2 + vInfo.x)) * mix(1.0, 0.55, uDay);
          neon = mix(neon, vColor * 2.6, vState.x);
          neon = mix(neon, uNight * 1.6 + neon * 0.12, vState.y);
          gl_FragColor = vec4(neon, 1.0 - 0.82 * uGhost);
          #include <colorspace_fragment>
          #include <fog_fragment>
          return;
        }

        float diffuse = max(dot(n, uLightDir), 0.0);
        float hemi = 0.5 + 0.5 * n.y;
        vec3 nightColor = vColor * (0.34 + 0.46 * diffuse + 0.3 * hemi);
        // Daylight: the data colour on a lighter façade, lit by the sun.
        vec3 dayColor = mix(min(vColor * 1.9, vec3(1.0)), vec3(0.86, 0.89, 0.94), 0.28) * (0.6 + 0.5 * diffuse + 0.18 * hemi);
        vec3 color = mix(nightColor, dayColor, uDay);

        // Ground-level ambient occlusion and a lift toward the roof.
        color *= mix(mix(0.55, 0.78, uDay), 1.0, smoothstep(0.0, 5.0, vWorld.y));

        // Face selection uses the object-space normal: vLocal is in object
        // space, and buildings may be rotated by quarter turns.
        vec3 nl = normalize(vNormalL);
        bool side = abs(nl.y) < 0.5;
        bool xFace = abs(nl.x) > 0.5;
        float wFade = 1.0 - smoothstep(uWindowFar * 0.75, uWindowFar, vCamDist);
        vec3 dayGlass = vec3(0.40, 0.53, 0.66);
        if (side && vInfo.z > 0.5 && uWindows > 0.5 && wFade < 0.999) {
          // Far LOD: the average of the window grid instead of each window.
          vec3 avgNight = color * 0.62 + uWindowTint * vInfo.y * 0.22;
          vec3 avgDay = mix(color, dayGlass, 0.3);
          color = mix(color, mix(avgNight, avgDay, uDay), 1.0 - wFade);
        }
        if (side && vInfo.z > 0.5 && uWindows > 0.5 && wFade > 0.001) {
          float u = xFace ? vLocal.z + vScale.z * 0.5 : vLocal.x + vScale.x * 0.5;
          vec2 cell = vec2(u / uWindowGrid.x, vWorld.y / uWindowGrid.y);
          vec2 id = floor(cell);
          vec2 f = fract(cell);
          float win = step(0.24, f.x) * step(f.x, 0.76) * step(0.3, f.y) * step(f.y, 0.78);
          // Keep a margin at block edges and the ground floor.
          float edgeU = min(u, (xFace ? vScale.z : vScale.x) - u);
          win *= step(0.18, edgeU) * step(0.5, vWorld.y);
          // Face id from the dominant normal axis — exact per face, so the
          // hash is stable across a window (interpolated normals are not).
          float face = xFace ? sign(nl.x) : 2.0 * sign(nl.z);
          float r = hash12(id + vec2(vInfo.x, face * 17.0));
          // Windows come on one by one as the evening darkens (and go off at dawn).
          float lit = step(r, vInfo.y * smoothstep(0.8, 0.15, uDay));
          float flicker = 0.85 + 0.15 * sin(uTime * 0.7 + r * 40.0);
          vec3 litColor = mix(uWindowTint, vColor * 2.2, 0.35) * flicker;
          vec3 nightWin = mix(color * 0.45, litColor, lit);
          vec3 dayWin = mix(color * 0.7, dayGlass, 0.55 + 0.12 * r);
          color = mix(color, mix(nightWin, dayWin, uDay), win * wFade);
        }

        // Glass curtain walls (metropolis): reflect the night sky at grazing angles.
        if (uGlass > 0.5 && side && vInfo.z > 0.5) {
          float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
          vec3 sky = mix(uSkyLow, uSkyHigh, clamp(vWorld.y / 70.0, 0.0, 1.0));
          sky = mix(sky, vec3(0.62, 0.75, 0.9), uDay);
          color = mix(color, sky * 1.4 + color * 0.4, fresnel * 0.65);
          // Faint vertical mullions.
          float u2 = xFace ? vLocal.z : vLocal.x;
          color *= 0.92 + 0.08 * step(0.08, fract(u2 / uWindowGrid.x));
        }

        // Thin bright edge along each block's roofline.
        float roof = smoothstep(vScale.y * 0.5 - 0.08, vScale.y * 0.5, vLocal.y);
        color += vColor * roof * 0.55 * (side ? 1.0 : 0.0);
        if (!side && nl.y > 0.5) color = color * 1.12 + vColor * 0.12;

        // Hover / selection: lift the color and add a view-dependent rim.
        float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.0);
        float hl = vState.x;
        color = mix(color, color * 1.22 + uHighlight * (0.06 + rim * 0.42), hl);
        color += uHighlight * vState.z * 0.05 * (0.6 + 0.4 * sin(uTime * 3.0));

        // Dim buildings outside the current focus.
        color = mix(color, mix(uNight * 1.6, vec3(0.72, 0.76, 0.82), uDay) + color * 0.18, vState.y);

        gl_FragColor = vec4(color, 1.0 - 0.82 * uGhost);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * Roads and link arcs as ribbons. Per-vertex: aT (0→1 along the road),
 * aSide (−1/1 across), aRoad (road index), aMeta (x length, y kind 0 street /
 * 1 arc, z broken). Per-road state comes from `uState`, an RGBA8 texture:
 * r highlight, g dim, b direction (0 none, 85 outgoing, 170 incoming, 255 both).
 */
export function createRoadMaterial(stateTexture) {
  const material = new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uStateWidth: { value: 1 },
        uArcVisibility: { value: 0.5 },
        uStreetVisibility: { value: 1 },
        uFlow: { value: 1 },
        uStreetColor: { value: new THREE.Color(palette.cyan400) },
        uArcColor: { value: new THREE.Color(palette.violet400) },
        uOutColor: { value: new THREE.Color(palette.cyan400) },
        uInColor: { value: new THREE.Color("#ffb36b") },
        uBrokenColor: { value: new THREE.Color(palette.danger) },
      },
    ]),
    vertexShader: /* glsl */ `
      attribute float aT;
      attribute float aSide;
      attribute float aRoad;
      attribute vec3 aMeta;
      uniform sampler2D uState;
      uniform float uStateWidth;
      varying float vT;
      varying float vSide;
      varying vec3 vMeta;
      varying vec4 vState;
      #include <fog_pars_vertex>

      void main() {
        int index = int(aRoad + 0.5);
        int width = int(uStateWidth + 0.5);
        vState = texelFetch(uState, ivec2(index - (index / width) * width, index / width), 0);
        vT = aT;
        vSide = aSide;
        vMeta = aMeta;
        vec4 mvPosition = viewMatrix * modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uArcVisibility;
      uniform float uStreetVisibility;
      uniform float uFlow;
      uniform vec3 uStreetColor;
      uniform vec3 uArcColor;
      uniform vec3 uOutColor;
      uniform vec3 uInColor;
      uniform vec3 uBrokenColor;
      varying float vT;
      varying float vSide;
      varying vec3 vMeta;
      varying vec4 vState;
      #include <fog_pars_fragment>

      void main() {
        float len = vMeta.x;
        bool arc = vMeta.y > 0.5;
        bool broken = vMeta.z > 0.5;
        float hl = vState.r;
        float dim = vState.g;
        float dir = vState.b;

        float across = abs(vSide);
        float body = 1.0 - smoothstep(0.55, 1.0, across);
        float core = 1.0 - smoothstep(0.0, 0.22, across);

        // Directional pulses travel from source to target.
        float phase = fract(vT * len * 0.22 - uTime * 0.45 * uFlow);
        float pulse = smoothstep(0.0, 0.06, phase) * (1.0 - smoothstep(0.06, 0.3, phase));

        vec3 color = arc ? uArcColor : uStreetColor;
        float alpha = arc ? 0.16 * uArcVisibility : 0.22 * uStreetVisibility;
        alpha = alpha * body + core * (arc ? 0.12 * uArcVisibility : 0.3 * uStreetVisibility);
        alpha += pulse * core * (arc ? 0.35 * uArcVisibility : 0.4 * uStreetVisibility);

        if (hl > 0.01) {
          vec3 hlColor = dir > 0.9 ? mix(uOutColor, uInColor, 0.5) : dir > 0.55 ? uInColor : uOutColor;
          color = mix(color, hlColor, hl);
          alpha = mix(alpha, body * 0.55 + core * 0.45 + pulse * 0.9, hl);
        }

        if (broken) {
          color = uBrokenColor;
          if (fract(vT * len * 0.5) > 0.55) discard;
          alpha = max(alpha, body * 0.5 + core * 0.4);
        }

        alpha *= 1.0 - dim * 0.85;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color, min(alpha, 1.0));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  // Assigned after merge(): UniformsUtils clones textures, and this one must
  // stay the live instance the scene updates.
  material.uniforms.uState = { value: stateTexture };
  return material;
}

/** Ground: night plane with a faint survey grid fading toward the horizon. */
export function createGroundMaterial(radius) {
  return new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uRadius: { value: radius },
        uBase: { value: new THREE.Color(palette.night950) },
        uGrid: { value: new THREE.Color(palette.night600) },
        uGlow: { value: new THREE.Color(palette.electric500) },
        uDay: { value: 0 },
        uGhost: { value: 0 },
      },
    ]),
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRadius;
      uniform vec3 uBase;
      uniform vec3 uGrid;
      uniform vec3 uGlow;
      uniform float uDay;
      uniform float uGhost;
      varying vec3 vWorld;
      #include <fog_pars_fragment>

      float gridLine(vec2 p, float spacing, float width) {
        vec2 g = abs(fract(p / spacing - 0.5) - 0.5) * spacing;
        vec2 aa = fwidth(p) * 1.2;
        vec2 l = 1.0 - smoothstep(vec2(width) - aa, vec2(width) + aa, g);
        return max(l.x, l.y);
      }

      void main() {
        vec2 p = vWorld.xz;
        float d = length(p) / uRadius;
        float fine = gridLine(p, 4.0, 0.03) * 0.35;
        float coarse = gridLine(p, 20.0, 0.06) * 0.6;
        float fade = 1.0 - smoothstep(0.6, 1.9, d);
        vec3 color = uBase + uGrid * (fine + coarse) * fade * 0.55;
        color += uGlow * 0.05 * (1.0 - smoothstep(0.0, 1.2, d));
        vec3 day = vec3(0.64, 0.69, 0.74) - vec3(0.1, 0.1, 0.08) * (fine + coarse) * fade;
        color = mix(color, day, uDay);
        gl_FragColor = vec4(color, 1.0 - 0.7 * uGhost);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

/** District plate: tinted disc with a soft rim. Opacity tracks focus. */
export function createDistrictMaterial(color, radius) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: 1 },
      uRadius: { value: radius },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uRadius;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        // Rim width in world units so it stays a fine line up close.
        float w = d * uRadius;
        float rim = smoothstep(uRadius - 0.45, uRadius - 0.15, w) * (1.0 - smoothstep(uRadius - 0.15, uRadius, w));
        float fill = (1.0 - smoothstep(0.2, 1.0, d)) * 0.07 + 0.025;
        float alpha = (fill + rim * 0.55) * uStrength * step(d, 1.0);
        gl_FragColor = vec4(uColor, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Soft contact shadow under each building (instanced unit quads). */
export function createShadowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uStrength: { value: 0.55 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 q = abs(vUv - 0.5) * 2.0;
        float d = max(q.x, q.y);
        float a = (1.0 - smoothstep(0.35, 1.0, d)) * uStrength;
        gl_FragColor = vec4(0.0, 0.0, 0.02, a);
      }
    `,
  });
}

/** Ambient floating particles drifting upward and wrapping around. */
export function createParticleMaterial(pixelRatio) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: 28 },
      uSize: { value: 26 * pixelRatio },
      uColor: { value: new THREE.Color(palette.cyan400) },
    },
    vertexShader: /* glsl */ `
      attribute float aSpeed;
      uniform float uTime;
      uniform float uHeight;
      uniform float uSize;
      varying float vFade;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * aSpeed, uHeight);
        p.x += sin(uTime * 0.2 + position.z) * 0.6;
        vFade = smoothstep(0.0, 3.0, p.y) * (1.0 - smoothstep(uHeight - 6.0, uHeight, p.y));
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize / -mv.z;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.0, 1.0, d)) * 0.5 * vFade;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}
