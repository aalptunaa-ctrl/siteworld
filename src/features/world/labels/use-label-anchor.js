/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useCallback, useRef } from "react";

import { registerLabel, unregisterLabel } from "./label-registry.js";

/** Ref callback that anchors a DOM element to a world position. */
export function useLabelAnchor(id, position, options) {
  const elRef = useRef(null);
  const key = `${id}@${position.join(",")}`;
  return useCallback(
    (el) => {
      if (elRef.current) unregisterLabel(id, elRef.current);
      elRef.current = el;
      if (el) registerLabel(id, el, position, options);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures id and position by value.
    [key, options?.scaleWithDistance],
  );
}
