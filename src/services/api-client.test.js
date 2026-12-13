/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { AppError } from "@/lib/errors.js";

import { createApiClient } from "./api-client.js";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const projectSchema = z.object({ id: z.string(), name: z.string() });

describe("createApiClient", () => {
  it("joins base URL and path and returns validated data", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ ok: true, data: { id: "p1", name: "Acme" } }));
    const client = createApiClient("/api/", fetchImpl);

    await expect(client.request("/projects/p1", projectSchema)).resolves.toEqual({ id: "p1", name: "Acme" });
    expect(fetchImpl).toHaveBeenCalledWith("/api/projects/p1", expect.objectContaining({ method: "GET" }));
  });

  it("sends JSON bodies with a content type", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ ok: true, data: { id: "p2", name: "New" } }));
    const client = createApiClient("/api", fetchImpl);

    await client.request("projects", projectSchema, { method: "POST", body: { name: "New" } });
    const init = fetchImpl.mock.calls[0]?.[1] ?? {};
    expect(init.body).toBe(JSON.stringify({ name: "New" }));
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("rejects responses that don't match the schema", async () => {
    const client = createApiClient("/api", async () => jsonResponse({ ok: true, data: { id: 42 } }));

    await expect(client.request("projects/p1", projectSchema)).rejects.toMatchObject({
      code: "invalid_response",
    });
  });

  it("surfaces the server's error code, message and field errors", async () => {
    const client = createApiClient("/api", async () =>
      jsonResponse(
        {
          ok: false,
          error: { code: "unsafe_url", message: "Private address", fields: { url: ["Blocked"] } },
        },
        422,
      ),
    );

    const error = await client.request("scans", projectSchema).catch((e) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "unsafe_url", message: "Private address", status: 422 });
    expect(error.fields).toEqual({ url: ["Blocked"] });
  });

  it("maps HTTP status when the error body is not an API envelope", async () => {
    const client = createApiClient("/api", async () => new Response("Not Found", { status: 404 }));

    await expect(client.request("missing", projectSchema)).rejects.toMatchObject({
      code: "not_found",
      status: 404,
    });
  });

  it("converts network failures into a network_error", async () => {
    const client = createApiClient("/api", async () => {
      throw new TypeError("fetch failed");
    });

    await expect(client.request("projects", projectSchema)).rejects.toMatchObject({ code: "network_error" });
  });
});
