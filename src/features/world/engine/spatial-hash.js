/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Uniform grid of circles for fast overlap checks during layout. Keeps
 * placement near O(n) instead of comparing every building with every other.
 */
export class SpatialHash {
  constructor(cellSize) {
    this.cellSize = cellSize;
    /** @type {Map<string, {x: number, z: number, r: number}[]>} */
    this.cells = new Map();
    this.maxRadius = 0;
  }

  key(cx, cz) {
    return `${cx},${cz}`;
  }

  insert(x, z, r) {
    const item = { x, z, r };
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    const k = this.key(cx, cz);
    const list = this.cells.get(k);
    if (list) list.push(item);
    else this.cells.set(k, [item]);
    this.maxRadius = Math.max(this.maxRadius, r);
  }

  /** True when a circle at (x, z) with radius r overlaps any stored circle. */
  collides(x, z, r) {
    const reach = r + this.maxRadius;
    const minX = Math.floor((x - reach) / this.cellSize);
    const maxX = Math.floor((x + reach) / this.cellSize);
    const minZ = Math.floor((z - reach) / this.cellSize);
    const maxZ = Math.floor((z + reach) / this.cellSize);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cz = minZ; cz <= maxZ; cz++) {
        const list = this.cells.get(this.key(cx, cz));
        if (!list) continue;
        for (const item of list) {
          const dx = item.x - x;
          const dz = item.z - z;
          const min = item.r + r;
          if (dx * dx + dz * dz < min * min) return true;
        }
      }
    }
    return false;
  }
}
