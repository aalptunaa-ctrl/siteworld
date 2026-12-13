/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Shared, mutable input state for walk mode. The on-screen touch pad (DOM)
 * writes here and the walk controller (render loop) reads it every frame,
 * so touch input never goes through React state.
 */
export const walkInput = { forward: 0, turn: 0 };

export function resetWalkInput() {
  walkInput.forward = 0;
  walkInput.turn = 0;
}
