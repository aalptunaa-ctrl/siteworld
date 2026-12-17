/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import {
  adminConfig,
  createSession,
  mayAttempt,
  recordFailure,
  safeEqual,
  SESSION_COOKIE,
  SESSION_HOURS,
  verifyPassword,
} from "@/server/admin/auth.js";
import { clientIp } from "@/server/http/client-ip.js";

/** POST /ops/<secret>/session — sign in (password) or out (intent=logout). Forms only. */

const notFound = () => new Response("Not found", { status: 404 });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** A relative redirect, so it works behind any proxy. */
function back(location, cookie) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  if (cookie) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

function cookieHeader(value, { path, maxAge }) {
  const parts = [`${SESSION_COOKIE}=${value}`, `Path=${path}`, `Max-Age=${maxAge}`, "HttpOnly", "SameSite=Strict"];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  return parts.join("; ");
}

/**
 * Same-origin form posts only. Browsers mark every request with Sec-Fetch-Site
 * (a header pages cannot forge); without it, the Origin must match the host.
 */
function fromThisSite(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  try {
    return Boolean(origin && host && new URL(origin).host === host);
  } catch {
    return false;
  }
}

export async function POST(request, { params }) {
  const { key } = await params;
  const config = adminConfig();
  if (!config || !safeEqual(key, config.path)) return notFound();
  const base = `/ops/${config.path}`;
  if (!fromThisSite(request)) return new Response("Forbidden", { status: 403 });

  const form = await request.formData().catch(() => null);
  if (!form) return back(base);

  if (form.get("intent") === "logout") return back(base, cookieHeader("", { path: base, maxAge: 0 }));

  const client = clientIp(request);
  if (!mayAttempt(client)) return back(`${base}?e=wait`);

  const password = String(form.get("password") ?? "");
  if (!(await verifyPassword(password, config.hash))) {
    recordFailure(client);
    // a steady, unhurried answer: no timing to learn from
    await pause(500 + Math.random() * 500);
    console.warn(`[ops] failed sign-in at ${new Date().toISOString()}`);
    return back(`${base}?e=1`);
  }
  return back(base, cookieHeader(createSession(config), { path: base, maxAge: SESSION_HOURS * 3600 }));
}
