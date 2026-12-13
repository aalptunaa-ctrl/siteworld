/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. MIT License. */

import { connection } from "next/server";

import { publicConfig } from "@/server/demo/policy.js";
import { handle, ok } from "@/server/http/respond.js";

/** GET /api/config — deployment settings the browser needs (demo limits, bot-check key). No secrets. */
export const GET = handle(async () => {
  await connection();
  return ok(publicConfig());
});
