/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Scans started in this browser. On the public demo there is no shared list
 * of scans, so "recent scans" are the ones this visitor remembers here.
 */
const KEY = "sw-my-scans";
const MAX = 20;

export function getMyScans() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((id) => typeof id === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function rememberScan(id) {
  try {
    const next = [id, ...getMyScans().filter((x) => x !== id)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked (private mode): the scan still works, it just isn't listed.
  }
}
