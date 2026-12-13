/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { finding } from "./catalog.js";
import { detectTechnologies, vulnerableLibraries } from "./technology.js";

/**
 * Passive security checks: response headers, cookie attributes, page markup,
 * library versions from file URLs, the TLS certificate and the http→https
 * redirect. No probing, fuzzing or exploit attempts — and no "secure"
 * verdict: a clean result means these specific checks passed.
 */

const HSTS_MIN = 15_552_000; // 180 days
const TLS_WARN_DAYS = 30;
const TLS_CRITICAL_DAYS = 7;

export function securityPageFindings(page) {
  const out = [];
  const pageId = page.id;
  const url = page.final_url;
  const h = page.meta?.headers ?? {};
  const facts = page.meta?.tech?.ux;
  const https = url.startsWith("https:");

  if (!https) {
    out.push(finding("https-missing", { pageId, evidence: { url, value: "http://" } }));
    if (facts?.passwordOnHttp) out.push(finding("password-over-http", { pageId, evidence: { url } }));
  } else {
    const hsts = h["strict-transport-security"];
    if (!hsts) out.push(finding("hsts-missing", { pageId, evidence: { url, value: "header absent" } }));
    else {
      const maxAge = Number(/max-age\s*=\s*"?(\d+)/i.exec(hsts)?.[1] ?? 0);
      if (maxAge < HSTS_MIN)
        out.push(
          finding("hsts-weak", {
            pageId,
            evidence: { url, value: `Strict-Transport-Security: ${hsts}`, expected: `max-age ≥ ${HSTS_MIN}` },
          }),
        );
    }
    if (facts?.insecureForms?.length)
      out.push(finding("insecure-form", { pageId, evidence: { url, items: facts.insecureForms } }));
  }

  const csp = h["content-security-policy"] ?? null;
  const cspMeta = facts?.cspMeta ?? null;
  if (!csp && !cspMeta)
    out.push(finding("csp-missing", { pageId, evidence: { url, value: "header absent" } }));
  else {
    const policy = csp ?? cspMeta;
    const scriptSrc = directive(policy, "script-src") ?? directive(policy, "default-src");
    if (scriptSrc) {
      const unsafeInline =
        /'unsafe-inline'/i.test(scriptSrc) && !/'nonce-|'sha(256|384|512)-|'strict-dynamic'/i.test(scriptSrc);
      const unsafeEval = /'unsafe-eval'/i.test(scriptSrc);
      if (unsafeInline || unsafeEval)
        out.push(
          finding("csp-unsafe", {
            pageId,
            evidence: {
              url,
              value: `script-src ${scriptSrc}`.slice(0, 300),
              items: [
                unsafeInline && "'unsafe-inline' without nonce/hash",
                unsafeEval && "'unsafe-eval'",
              ].filter(Boolean),
            },
          }),
        );
    }
  }
  if (!h["x-frame-options"] && !(csp && directive(csp, "frame-ancestors")))
    out.push(
      finding("clickjacking-unprotected", {
        pageId,
        evidence: { url, value: "no X-Frame-Options, no frame-ancestors" },
      }),
    );
  if (!/nosniff/i.test(h["x-content-type-options"] ?? ""))
    out.push(finding("nosniff-missing", { pageId, evidence: { url } }));
  if (!h["referrer-policy"]) out.push(finding("referrer-policy-missing", { pageId, evidence: { url } }));

  const disclosed = [];
  if (/\/\d+(\.\d+)+/.test(h.server ?? "")) disclosed.push(`Server: ${h.server}`);
  if (/\d+\.\d+/.test(h["x-powered-by"] ?? "")) disclosed.push(`X-Powered-By: ${h["x-powered-by"]}`);
  if (h["x-aspnet-version"]) disclosed.push(`X-AspNet-Version: ${h["x-aspnet-version"]}`);
  if (disclosed.length)
    out.push(finding("version-disclosure", { pageId, evidence: { url, items: disclosed } }));

  const weak = (h.cookies ?? [])
    .map((c) => {
      const missing = [];
      if (https && !c.secure) missing.push("Secure");
      if (!c.httpOnly) missing.push("HttpOnly");
      if (!c.sameSite) missing.push("SameSite");
      return missing.length ? `${c.name}: missing ${missing.join(", ")}` : null;
    })
    .filter(Boolean);
  if (weak.length) {
    out.push(
      finding("cookie-flags", {
        pageId,
        // Missing Secure on HTTPS is the serious part; HttpOnly/SameSite alone are hardening.
        severity: weak.some((w) => w.includes("Secure")) ? "moderate" : "minor",
        evidence: { url, items: weak },
        confidence: 0.9,
        description:
          "Cookies are set without some security attributes. Some cookies (e.g. read by scripts on purpose) legitimately skip HttpOnly — check each one.",
      }),
    );
  }

  for (const v of vulnerableLibraries(detectTechnologies([page]))) {
    out.push(
      finding("vulnerable-library", {
        pageId,
        title: `${v.name}${v.version ? ` ${v.version}` : ""}: known vulnerabilities`,
        evidence: { url, value: v.advisory, items: v.evidence },
        confidence: v.version ? 0.8 : 0.7,
        severity: v.endOfLife ? "moderate" : "serious",
      }),
    );
  }
  return out;
}

/**
 * @param {{ tls?: object | null, tlsError?: string | null, httpRedirect?: { redirects: boolean, finalUrl?: string, status?: number } | null, rootUrl: string }} probes
 */
export function securitySiteFindings(probes) {
  const out = [];
  if (
    probes.tls?.daysLeft !== null &&
    probes.tls?.daysLeft !== undefined &&
    probes.tls.daysLeft < TLS_WARN_DAYS
  ) {
    out.push(
      finding("tls-expiring", {
        severity: probes.tls.daysLeft < TLS_CRITICAL_DAYS ? "critical" : "serious",
        title: probes.tls.daysLeft < 0 ? "TLS certificate has expired" : undefined,
        source: "measured",
        evidence: {
          url: probes.rootUrl,
          value: `expires ${probes.tls.validTo} (${probes.tls.daysLeft} days)`,
          expected: `more than ${TLS_WARN_DAYS} days left`,
        },
      }),
    );
  }
  if (probes.httpRedirect && !probes.httpRedirect.redirects) {
    out.push(
      finding("http-no-redirect", {
        source: "measured",
        evidence: {
          url: probes.httpRedirect.url,
          value: `HTTP ${probes.httpRedirect.status} at ${probes.httpRedirect.finalUrl}`,
          expected: "301 to https://",
        },
      }),
    );
  }
  return out;
}

function directive(policy, name) {
  for (const part of policy.split(";")) {
    const [key, ...values] = part.trim().split(/\s+/);
    if (key?.toLowerCase() === name) return values.join(" ");
  }
  return null;
}
