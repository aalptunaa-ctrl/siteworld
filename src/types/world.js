/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Output of the world-generation engine, consumed by the R3F scene. Vectors
 * are plain arrays so the engine stays Three.js-free and Worker-ready.
 *
 * @typedef {[number, number, number]} Vec3
 * @typedef {[number, number]} Vec2 Ground-plane point (x, z).
 */

export const visualizationModes = /** @type {const} */ ([
  "city",
  "network",
  "health",
  "technical",
  "seo",
  "accessibility",
  "performance",
]);
/** @typedef {typeof visualizationModes[number]} VisualizationMode */

export const layoutStyles = /** @type {const} */ (["organic", "radial", "grid", "network"]);
/** @typedef {typeof layoutStyles[number]} LayoutStyle */

/** Procedural building archetypes — parameter sets, not separate models. */
export const buildingArchetypes = /** @type {const} */ ([
  "landmark",
  "hub",
  "commercial",
  "library",
  "knowledge-tower",
  "service-center",
  "residential",
  "utility",
]);
/** @typedef {typeof buildingArchetypes[number]} BuildingArchetype */

/**
 * One box of a building. Buildings are stacks of blocks (base, setbacks,
 * crown) so every archetype renders through a single instanced mesh.
 *
 * @typedef {object} BuildingBlock
 * @property {Vec3} offset Center offset from the building origin.
 * @property {Vec3} size
 * @property {boolean} windows Draw the window grid on this block.
 */

/**
 * @typedef {object} WorldBuilding
 * @property {string} id
 * @property {string} pageId
 * @property {string} districtId
 * @property {import("./website.js").PageType} pageType
 * @property {BuildingArchetype} archetype
 * @property {Vec3} position Ground-center of the footprint.
 * @property {Vec3} size Overall footprint width, height, depth.
 * @property {number} rotationY
 * @property {BuildingBlock[]} blocks
 * @property {number} seed Deterministic per-building seed for façade variation.
 * @property {number} litRatio 0–1 share of windows lit (content density).
 */

/**
 * @typedef {object} WorldRoad
 * @property {string} id
 * @property {string[]} edgeIds
 * @property {string} fromBuildingId
 * @property {string} toBuildingId
 * @property {"street" | "arc"} kind Street = navigation hierarchy (BFS tree); arc = cross-link.
 * @property {Vec3[]} path Sampled polyline in world space.
 * @property {boolean} isBroken
 * @property {boolean} bidirectional
 */

/**
 * @typedef {object} WorldDistrict
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {string} colorKey
 * @property {Vec2} center
 * @property {number} radius
 * @property {string[]} buildingIds
 * @property {boolean} isFallback
 */

/**
 * @typedef {object} GeneratedWorld
 * @property {string} id
 * @property {string} siteId
 * @property {import("./common.js").DataSource} source
 * @property {LayoutStyle} layout
 * @property {number} seed
 * @property {string} rootBuildingId
 * @property {WorldBuilding[]} buildings
 * @property {WorldRoad[]} roads
 * @property {WorldDistrict[]} districts
 * @property {{ min: Vec3, max: Vec3, radius: number }} bounds
 * @property {string} engineVersion
 */
