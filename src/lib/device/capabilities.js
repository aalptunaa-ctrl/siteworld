/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * @typedef {object} DeviceCapabilities
 * @property {"webgl2" | "webgl1" | "none"} webgl
 * @property {number | null} cpuCores navigator.hardwareConcurrency, null when hidden.
 * @property {number | null} memoryGb navigator.deviceMemory (Chromium only), null otherwise.
 * @property {number} devicePixelRatio
 * @property {boolean} isCoarsePointer
 * @property {boolean} prefersReducedMotion
 * @property {boolean} isSoftwareRenderer Renderer string reports a software rasterizer.
 */

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|software|basic render/i;

/**
 * Browser-only. Probes WebGL with a throwaway canvas and releases the context.
 * @returns {DeviceCapabilities}
 */
export function detectCapabilities() {
  if (typeof window === "undefined") {
    throw new Error("detectCapabilities() must run in the browser.");
  }

  const canvas = document.createElement("canvas");
  let webgl = "none";
  let isSoftwareRenderer = false;
  let gl = null;

  try {
    gl = canvas.getContext("webgl2");
    if (gl) {
      webgl = "webgl2";
    } else {
      gl = canvas.getContext("webgl");
      if (gl) webgl = "webgl1";
    }
    if (gl) {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      const renderer = info
        ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
        : String(gl.getParameter(gl.RENDERER));
      isSoftwareRenderer = SOFTWARE_RENDERER.test(renderer);
    }
  } catch {
    webgl = "none";
  } finally {
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }

  return {
    webgl,
    cpuCores: typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : null,
    memoryGb: typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : null,
    devicePixelRatio: window.devicePixelRatio || 1,
    isCoarsePointer: window.matchMedia("(pointer: coarse)").matches,
    prefersReducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    isSoftwareRenderer,
  };
}

/**
 * Pick a sensible default quality preset. Pure, so it is unit-tested and the
 * user can always override the result.
 *
 * @param {DeviceCapabilities} caps
 * @returns {import("@/config/quality.js").QualityLevel | "unsupported"}
 */
export function recommendQuality(caps) {
  // three.js (r163+) renders with WebGL 2 only; WebGL 1 devices get the 2D map.
  if (caps.webgl !== "webgl2") return "unsupported";
  if (caps.isSoftwareRenderer) return "low";

  const cores = caps.cpuCores ?? 4;
  const memory = caps.memoryGb ?? 4;

  if (caps.isCoarsePointer) {
    // Phones and tablets: thermals and battery matter more than peak detail.
    return cores >= 8 && memory >= 6 ? "medium" : "low";
  }
  if (cores <= 2 || memory <= 2) return "low";
  if (cores >= 12 && memory >= 8) return "ultra";
  if (cores >= 8) return "high";
  return "medium";
}
