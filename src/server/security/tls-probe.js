/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import tls from "node:tls";

import { createGuardedLookup, publicInternetGuard } from "./ssrf.js";

/**
 * Read the TLS certificate a host presents — one handshake, no request sent.
 * The connection goes through the same guarded DNS lookup as every fetch.
 *
 * @returns {Promise<{ validTo: string, validFrom: string, daysLeft: number, issuer: string | null,
 *   subject: string | null, protocol: string | null, authorized: boolean, authorizationError: string | null }>}
 */
export function probeTls(host, { port = 443, guard = publicInternetGuard, timeoutMs = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({
      host,
      port,
      servername: host,
      lookup: createGuardedLookup(guard),
      rejectUnauthorized: false, // read the certificate even when it's invalid; report validity separately
      ALPNProtocols: ["http/1.1"],
    });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("TLS handshake timed out."));
    }, timeoutMs);
    socket.once("secureConnect", () => {
      clearTimeout(timer);
      const cert = socket.getPeerCertificate();
      const result = {
        validFrom: cert?.valid_from ?? null,
        validTo: cert?.valid_to ?? null,
        daysLeft: cert?.valid_to ? Math.floor((Date.parse(cert.valid_to) - Date.now()) / 86_400_000) : null,
        issuer: cert?.issuer?.O ?? cert?.issuer?.CN ?? null,
        subject: cert?.subject?.CN ?? null,
        protocol: socket.getProtocol(),
        authorized: socket.authorized,
        authorizationError: socket.authorizationError ? String(socket.authorizationError) : null,
      };
      socket.end();
      resolve(result);
    });
    socket.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}
