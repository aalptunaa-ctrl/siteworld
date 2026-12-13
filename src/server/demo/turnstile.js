/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { AppError } from "@/lib/errors.js";

import { serverEnv } from "../env.js";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Cloudflare Turnstile: checks the token the widget produced in the browser.
 * Does nothing unless both keys are configured. Fails closed: if Cloudflare
 * can't be reached, the scan is refused rather than let through unchecked.
 */
export async function verifyTurnstile(token, ip, { env = serverEnv(), fetchImpl = fetch } = {}) {
  if (!env.TURNSTILE_SECRET_KEY || !env.TURNSTILE_SITE_KEY) return;
  const refuse = () =>
    new AppError("bot_check_failed", "Please complete the bot check and try again.", { status: 403 });
  if (typeof token !== "string" || !token || token.length > 2048) throw refuse();
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });
  if (ip && ip !== "local") body.set("remoteip", ip);
  let result;
  try {
    const res = await fetchImpl(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(8000) });
    result = await res.json();
  } catch (error) {
    console.warn("[turnstile] verification unavailable:", error?.message ?? error);
    throw refuse();
  }
  if (!result?.success) throw refuse();
}
