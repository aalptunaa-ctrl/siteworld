/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useEffect } from "react";

import "./globals.css";

/**
 * Last-resort boundary for errors in the root layout itself. It replaces the
 * whole document, so it stays dependency-light and only uses global styles.
 */
export default function GlobalError({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-blueprint flex min-h-dvh items-center justify-center px-4">
        <main className="flex max-w-md flex-col items-center gap-4 text-center">
          <h1 className="text-2xl">SiteWorld couldn&apos;t start</h1>
          <p className="text-ink-200">
            Something failed while loading the app. Try again; if it keeps happening, the service may be
            temporarily unavailable.
          </p>
          <button
            type="button"
            onClick={retry}
            className="h-10 rounded-sm bg-electric-500 px-4 text-sm font-medium text-white hover:bg-electric-400"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
