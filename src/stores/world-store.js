/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { create } from "zustand";

/**
 * State of the world currently on screen. One store for the whole 3D view;
 * components subscribe to single fields so a hover never re-renders panels.
 *
 * Camera moves are commands with a nonce: the camera rig reacts to each new
 * command once, and UI code never touches Three.js objects directly.
 */

export const emptyFilters = Object.freeze({
  districts: [],
  pageTypes: [],
  health: [],
  minImportance: 0,
  maxDepth: null,
  brokenLinksOnly: false,
  /** Score filter: pages whose score in this category is at most `maxScore` (unmeasured pages never match). */
  scoreCategory: null,
  maxScore: 100,
});

const initialState = {
  worldKey: null,
  selectedBuildingId: null,
  hoveredBuildingId: null,
  focusedDistrictId: null,
  searchQuery: "",
  filters: emptyFilters,
  mode: /** @type {import("@/types/world.js").VisualizationMode} */ ("city"),
  detailPanelOpen: false,
  /** "orbit" overview, "walk" at street level, or "interior" inside a page's house. */
  viewMode: /** @type {"orbit" | "walk" | "interior"} */ ("orbit"),
  /** Where walk mode starts: { x, z, yaw }. Set by startWalk / exitInterior. */
  walkSpawn: null,
  /** Walk camera: "third" shows the walker's own figure from behind, "first" is eye level. */
  walkView: /** @type {"third" | "first"} */ ("third"),
  interiorPageId: null,
  selectedRoomId: null,
  /** Building interior: active floor index, content/analysis mode, item open in the inspector. */
  interiorFloor: 0,
  interiorMode: /** @type {"content" | "analysis"} */ ("content"),
  inspectItemId: null,
  elevatorOpen: false,
  /** Camera pose in the city before entering a building, restored on the way out. */
  cityPose: null,
  /** View to return to when leaving an interior. */
  interiorReturn: /** @type {"orbit" | "walk"} */ ("orbit"),
  /** Page whose door the walker is standing at, if any. */
  nearDoorPageId: null,
  currentStreet: null,
  /** @type {{ type: "focus-building" | "focus-district" | "focus-point" | "focus-entrance" | "restore" | "fit" | "reset" | "zoom", target?: string, point?: [number, number], amount?: number, nonce: number } | null} */
  cameraCommand: null,
  /** 0–1 while a large city streams in chunk by chunk. */
  cityProgress: 1,
};

let nonce = 0;
const command = (cmd) => ({ ...cmd, nonce: ++nonce });

export const useWorldStore = create((set, get) => ({
  ...initialState,

  /** Reset everything when a different world opens. */
  openWorld: (worldKey) => {
    if (get().worldKey === worldKey) return;
    set({ ...initialState, worldKey });
  },

  setCityProgress: (cityProgress) => {
    if (get().cityProgress !== cityProgress) set({ cityProgress });
  },
  /** Close-up of a building's entrance (the first step of entering it). */
  focusEntrance: (buildingId) =>
    set({ cameraCommand: command({ type: "focus-entrance", target: buildingId }) }),
  /** Fly the camera to a ground point (minimap clicks). */
  focusPoint: (x, z) => set({ cameraCommand: command({ type: "focus-point", point: [x, z] }) }),

  hoverBuilding: (id) => {
    if (get().hoveredBuildingId !== id) set({ hoveredBuildingId: id });
  },

  selectBuilding: (id, { focus = true } = {}) =>
    set({
      selectedBuildingId: id,
      detailPanelOpen: id !== null,
      focusedDistrictId: null,
      cameraCommand: id && focus ? command({ type: "focus-building", target: id }) : get().cameraCommand,
    }),

  clearSelection: () => set({ selectedBuildingId: null, detailPanelOpen: false }),

  focusDistrict: (id) =>
    set({
      focusedDistrictId: id,
      selectedBuildingId: null,
      detailPanelOpen: false,
      cameraCommand: command({ type: "focus-district", target: id }),
    }),

  clearDistrict: () => set({ focusedDistrictId: null }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setMode: (mode) => set({ mode }),
  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
  resetFilters: () => set({ filters: emptyFilters }),

  // ── Walk mode ───────────────────────────────────────────────────────────
  startWalk: (spawn) =>
    set({
      viewMode: "walk",
      walkSpawn: { ...spawn, nonce: ++nonce },
      detailPanelOpen: false,
      selectedBuildingId: null,
      hoveredBuildingId: null,
      focusedDistrictId: null,
    }),
  exitWalk: () =>
    set({
      viewMode: "orbit",
      nearDoorPageId: null,
      currentStreet: null,
      cameraCommand: command({ type: "fit" }),
    }),
  toggleWalkView: () => set((s) => ({ walkView: s.walkView === "third" ? "first" : "third" })),
  setNearDoor: (pageId) => {
    if (get().nearDoorPageId !== pageId) set({ nearDoorPageId: pageId });
  },
  setCurrentStreet: (name) => {
    if (get().currentStreet !== name) set({ currentStreet: name });
  },

  // ── Interiors ───────────────────────────────────────────────────────────
  enterInterior: (pageId, { cityPose } = {}) => {
    const s = get();
    set({
      viewMode: "interior",
      interiorPageId: pageId,
      interiorReturn: s.viewMode === "interior" ? s.interiorReturn : s.viewMode,
      cityPose: s.viewMode === "interior" ? s.cityPose : (cityPose ?? s.cityPose),
      interiorFloor: 0,
      inspectItemId: null,
      selectedRoomId: null,
      hoveredBuildingId: null,
      detailPanelOpen: false,
      nearDoorPageId: null,
    });
  },
  /** Leave the house: back to the street in front of its door, or to the overview. */
  exitInterior: (spawn) => {
    const s = get();
    const buildingId = s.interiorPageId ? `b:${s.interiorPageId}` : null;
    if (s.interiorReturn === "walk" && spawn) {
      set({
        viewMode: "walk",
        walkSpawn: { ...spawn, nonce: ++nonce },
        interiorPageId: null,
        selectedRoomId: null,
      });
    } else {
      set({
        viewMode: "orbit",
        interiorPageId: null,
        selectedRoomId: null,
        selectedBuildingId: buildingId,
        detailPanelOpen: buildingId !== null,
        inspectItemId: null,
        // Back to exactly where the city view was before going in.
        cameraCommand: s.cityPose
          ? command({ type: "restore", pose: s.cityPose })
          : buildingId
            ? command({ type: "focus-building", target: buildingId })
            : command({ type: "fit" }),
      });
    }
  },
  selectRoom: (id) => set({ selectedRoomId: id }),
  setInteriorFloor: (index) =>
    set({ interiorFloor: index, selectedRoomId: null, inspectItemId: null, elevatorOpen: false }),
  setElevatorOpen: (elevatorOpen) => set({ elevatorOpen }),
  setInteriorMode: (interiorMode) => set({ interiorMode }),
  inspectItem: (id) => set({ inspectItemId: id }),

  fitCity: () => set({ cameraCommand: command({ type: "fit" }) }),
  resetCamera: () => set({ cameraCommand: command({ type: "reset" }) }),
  zoom: (amount) => set({ cameraCommand: command({ type: "zoom", amount }) }),

  /** Escape: close the innermost thing that is open. Returns true if it closed something. */
  escape: () => {
    const s = get();
    if (s.viewMode === "interior" && s.inspectItemId) {
      set({ inspectItemId: null });
      return true;
    }
    if (s.viewMode === "interior" && s.selectedRoomId) {
      set({ selectedRoomId: null });
      return true;
    }
    if (s.detailPanelOpen || s.selectedBuildingId) {
      set({ selectedBuildingId: null, detailPanelOpen: false });
      return true;
    }
    if (s.focusedDistrictId) {
      set({ focusedDistrictId: null });
      return true;
    }
    return false;
  },
}));
