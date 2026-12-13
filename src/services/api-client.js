/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { publicEnv } from "@/lib/env.js";
import { AppError, errorMessages, toAppError } from "@/lib/errors.js";
import { apiErrorCodes } from "@/types/api.js";

const apiErrorSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: z.enum(apiErrorCodes),
    message: z.string(),
    fields: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

/** @param {number} status @returns {import("@/types/api.js").ApiErrorCode} */
function statusToCode(status) {
  if (status === 400) return "bad_request";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 422) return "validation_failed";
  if (status === 429) return "rate_limited";
  return "internal_error";
}

/**
 * @typedef {object} RequestOptions
 * @property {"GET" | "POST" | "PATCH" | "PUT" | "DELETE"} [method]
 * @property {unknown} [body]
 * @property {AbortSignal} [signal]
 * @property {Record<string, string>} [headers]
 */

/**
 * JSON client for SiteWorld's own API. Every response is validated with the
 * caller's Zod schema, so a backend change surfaces as a clear
 * `invalid_response` error instead of undefined data deep in a 3D component.
 */
export function createApiClient(
  baseUrl = publicEnv.NEXT_PUBLIC_API_BASE_URL,
  fetchImpl = (...args) => fetch(...args),
) {
  const base = baseUrl.replace(/\/+$/, "");

  return {
    /**
     * @template T
     * @param {string} path
     * @param {z.ZodType<T>} schema
     * @param {RequestOptions} [options]
     * @returns {Promise<T>}
     */
    async request(path, schema, options = {}) {
      const url = `${base}/${path.replace(/^\/+/, "")}`;
      let response;
      try {
        response = await fetchImpl(url, {
          method: options.method ?? "GET",
          headers: {
            Accept: "application/json",
            ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
            ...options.headers,
          },
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
          signal: options.signal,
          credentials: "same-origin",
        });
      } catch (error) {
        throw toAppError(error);
      }

      let json;
      try {
        json = await response.json();
      } catch (error) {
        const code = response.ok ? "invalid_response" : statusToCode(response.status);
        throw new AppError(code, errorMessages[code], { status: response.status, cause: error });
      }

      if (!response.ok) {
        const parsedError = apiErrorSchema.safeParse(json);
        if (parsedError.success) {
          const { code, message, fields } = parsedError.data.error;
          throw new AppError(code, message, { status: response.status, fields });
        }
        const code = statusToCode(response.status);
        throw new AppError(code, errorMessages[code], { status: response.status });
      }

      const envelope = z.object({ ok: z.literal(true), data: schema }).safeParse(json);
      if (!envelope.success) {
        throw new AppError("invalid_response", errorMessages.invalid_response, {
          status: response.status,
          cause: envelope.error,
        });
      }
      return envelope.data.data;
    },
  };
}

export const apiClient = createApiClient();
