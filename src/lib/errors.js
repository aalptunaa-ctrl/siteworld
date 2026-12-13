/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * The one error type the UI deals with. Lower layers (fetch, validation,
 * future crawler/API code) convert their failures into an AppError so screens
 * can show a specific, actionable message instead of a generic one.
 */
export class AppError extends Error {
  /**
   * @param {import("@/types/api.js").ApiErrorCode} code
   * @param {string} message
   * @param {{ status?: number | null, fields?: Record<string, string[]>, cause?: unknown }} [options]
   */
  constructor(code, message, options = {}) {
    super(message, { cause: options.cause });
    this.name = "AppError";
    this.code = code;
    this.status = options.status ?? null;
    this.fields = options.fields;
  }
}

/** @returns {value is AppError} */
export function isAppError(value) {
  return value instanceof AppError;
}

/** Normalize anything thrown into an AppError, preserving the original as `cause`. */
export function toAppError(error) {
  if (isAppError(error)) return error;
  if (typeof DOMException !== "undefined" && error instanceof DOMException && error.name === "AbortError") {
    return new AppError("network_error", "The request was cancelled.", { cause: error });
  }
  if (error instanceof TypeError) {
    // fetch() rejects with TypeError on network failure.
    return new AppError("network_error", "Couldn't reach the server. Check your connection and try again.", {
      cause: error,
    });
  }
  return new AppError("internal_error", "Something went wrong.", { cause: error });
}

/** User-facing copy per error code: what happened and what to do next. */
export const errorMessages = Object.freeze({
  bad_request: "The request wasn't valid. Check what you entered and try again.",
  validation_failed: "Some fields need attention before continuing.",
  unauthorized: "Sign in to continue.",
  forbidden: "You don't have access to this.",
  not_found: "This doesn't exist or was removed.",
  conflict: "This changed in the meantime. Reload and try again.",
  rate_limited: "Too many requests. Wait a moment and try again.",
  unsafe_url: "That address points to a private or unsupported network and can't be scanned.",
  internal_error: "Something went wrong on our side. Try again in a moment.",
  network_error: "Couldn't reach the server. Check your connection and try again.",
  invalid_response: "The server sent an unexpected response. Try again in a moment.",
});
