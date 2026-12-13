/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import * as THREE from "three";

/**
 * Where the camera is, for DOM overlays (the minimap). Written every frame
 * by the active camera controller; read on the overlay's own animation
 * frame — never through React state.
 */
export const cameraState = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 };

export function publishCamera(camera, target) {
  cameraState.x = camera.position.x;
  cameraState.y = camera.position.y;
  cameraState.z = camera.position.z;
  if (target) {
    cameraState.tx = target.x;
    cameraState.ty = target.y;
    cameraState.tz = target.z;
  } else {
    // Walking: look direction projected 10 units ahead.
    const dir = camera.getWorldDirection(scratch);
    cameraState.tx = camera.position.x + dir.x * 10;
    cameraState.tz = camera.position.z + dir.z * 10;
  }
}

const scratch = new THREE.Vector3();

/** Snapshot of the orbit pose, for returning to it later. */
export function cameraPose() {
  return {
    position: [cameraState.x, cameraState.y, cameraState.z],
    target: [cameraState.tx, cameraState.ty, cameraState.tz],
  };
}
