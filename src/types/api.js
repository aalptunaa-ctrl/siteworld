/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Standard API envelope. Every route handler returns one of these, and
 * `services/api-client.js` validates it before handing data to the UI.
 *
 * @template T
 * @typedef {{ ok: true, data: T }} ApiSuccess
 */
/**
 * @typedef {{ ok: false, error: { code: ApiErrorCode, message: string, fields?: Record<string, string[]> } }} ApiErrorBody
 */

export const apiErrorCodes = /** @type {const} */ ([
  "bad_request",
  "validation_failed",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "rate_limited",
  "unsafe_url",
  "internal_error",
  "network_error",
  "invalid_response",
]);

/** @typedef {typeof apiErrorCodes[number]} ApiErrorCode */
