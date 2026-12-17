/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

/**
 * Guards the operator's stats page before anything renders. Unless the page
 * is configured and the path carries its exact secret segment, /ops/… answers
 * like any address that doesn't exist: the ordinary 404 page.
 */

const sameText = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

function enabledPath() {
  const path = process.env.SITEWORLD_ADMIN_PATH?.trim();
  const hash = process.env.SITEWORLD_ADMIN_PASSWORD_HASH?.trim();
  const secret = process.env.SITEWORLD_ADMIN_SECRET?.trim();
  if (!path || !/^[\w-]{24,128}$/.test(path) || !hash?.startsWith("scrypt:") || !secret || secret.length < 32) return null;
  return path;
}

export function proxy(request) {
  const [, , key = "", ...rest] = request.nextUrl.pathname.split("/");
  const tail = rest.filter(Boolean);
  const path = enabledPath();
  const known = tail.length === 0 || (tail.length === 1 && tail[0] === "session");
  if (!path || !known || !sameText(key, path)) {
    // a path that matches nothing, so the global 404 page answers with a 404
    return NextResponse.rewrite(new URL("/_404", request.url));
  }
  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("Cache-Control", "no-store, max-age=0");
  // the secret path never leaves the site; same-origin forms keep their Origin
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Content-Security-Policy", "frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  return response;
}

export const config = { matcher: ["/ops", "/ops/:path*"] };
