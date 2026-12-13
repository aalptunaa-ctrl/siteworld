/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { z } from "zod";

import { normalizeUrl } from "@/features/world/graph/url.js";

/**
 * First-line validation of a URL typed by a user. This is input hygiene for
 * the form only — it checks the *string*. The crawler phase adds the real
 * SSRF defense (DNS resolution, IP range checks on every resolved address
 * and every redirect) on the server, which a string check can never replace.
 */

const PRIVATE_HOSTS = /^(localhost|.*\.localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export const websiteUrlSchema = z
  .string()
  .trim()
  .min(1, "Enter a website address.")
  .max(2048, "That address is too long.")
  .transform((value, ctx) => {
    const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`;
    let url;
    try {
      url = new URL(withScheme);
    } catch {
      ctx.addIssue({ code: "custom", message: "That doesn't look like a web address. Try example.com." });
      return z.NEVER;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      ctx.addIssue({ code: "custom", message: "Only http:// and https:// addresses can be scanned." });
      return z.NEVER;
    }
    const host = url.hostname.toLowerCase();
    if (url.username || url.password) {
      ctx.addIssue({ code: "custom", message: "Addresses with a username or password can't be scanned." });
      return z.NEVER;
    }
    if (PRIVATE_HOSTS.test(host) || IPV4.test(host) || host.startsWith("[")) {
      ctx.addIssue({ code: "custom", message: "Enter a public domain name, not a local or IP address." });
      return z.NEVER;
    }
    if (!host.includes(".") || host.endsWith(".")) {
      ctx.addIssue({ code: "custom", message: "Enter a full domain such as example.com." });
      return z.NEVER;
    }
    return normalizeUrl(url.toString());
  });

/** @returns {{ ok: true, url: string } | { ok: false, error: string }} */
export function validateWebsiteUrl(input) {
  const result = websiteUrlSchema.safeParse(input ?? "");
  return result.success
    ? { ok: true, url: result.data }
    : { ok: false, error: result.error.issues[0].message };
}
