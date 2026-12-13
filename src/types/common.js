/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Shared domain vocabulary. JSDoc typedefs document the data contracts for
 * editors; runtime validation of external data uses Zod at the boundaries.
 */

/** Where a piece of data came from. Demo data is never presented as a scan. */
export const dataSources = /** @type {const} */ (["demo", "scan"]);

/** @typedef {"demo" | "scan"} DataSource */
/** @typedef {string} IsoDateString ISO-8601 timestamp (UTC). */

/**
 * A measured value or an explicit "not measured". Health, accessibility and
 * performance metrics use this so missing data is never rendered as a score.
 *
 * @template T
 * @typedef {{ status: "measured", value: T, measuredAt: IsoDateString }
 *   | { status: "estimated", value: T, reason: string }
 *   | { status: "unavailable", reason: string }} Measured
 */

/** @template T @param {T} value @param {IsoDateString} measuredAt @returns {Measured<T>} */
export function measured(value, measuredAt) {
  return { status: "measured", value, measuredAt };
}

/** @param {string} reason @returns {Measured<never>} */
export function unavailable(reason) {
  return { status: "unavailable", reason };
}

/** True when a Measured value carries a number that may be displayed. */
export function hasValue(metric) {
  return metric != null && (metric.status === "measured" || metric.status === "estimated");
}
