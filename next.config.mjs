/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Two root layouts (one per language) need a global 404 for unmatched URLs.
  experimental: { globalNotFound: true },
  // Server-only libraries load from node_modules at runtime instead of being
  // bundled: undici ships a WASM HTTP parser, and axe-core builds the script it
  // injects into pages from its own source text, which bundling would mangle.
  serverExternalPackages: ["undici", "playwright-core", "axe-core"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
