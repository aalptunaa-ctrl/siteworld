/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * World-anchored DOM labels without a second React root per label.
 *
 * Labels are ordinary elements in the main React tree (`WorldLabels`). Each
 * registers its element and 3D anchor here; `LabelProjector`, inside the
 * canvas, projects every anchor once per frame and writes the element's
 * transform directly. Mounting and unmounting labels is plain React, so
 * switching scenes can't race a nested root.
 */

/** @type {Map<string, { el: HTMLElement, position: [number, number, number], scaleWithDistance?: number }>} */
export const labelAnchors = new Map();

export function registerLabel(id, el, position, options = {}) {
  el.style.visibility = "hidden";
  labelAnchors.set(id, { el, position, ...options });
}

export function unregisterLabel(id, el) {
  if (labelAnchors.get(id)?.el === el) labelAnchors.delete(id);
}
