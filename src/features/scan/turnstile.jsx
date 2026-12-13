/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useEffect, useImperativeHandle, useRef } from "react";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise;

function loadScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve(window.turnstile);
    s.onerror = () => {
      scriptPromise = undefined;
      reject(new Error("Turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/**
 * Cloudflare Turnstile bot check. Usually invisible ("interaction-only"):
 * it shows a checkbox only when Cloudflare isn't sure. `ref.current.token()`
 * waits for a token; `ref.current.reset()` gets a fresh one (tokens are
 * single-use).
 *
 * Cloudflare's script is a few megabytes, so it loads only once `active` is
 * true — when the visitor starts typing an address or submits the form.
 */
export function Turnstile({ siteKey, locale = "en", active = true, ref }) {
  const box = useRef(null);
  const widget = useRef(null);
  const state = useRef({ token: null, waiters: [] });

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const settle = (token) => {
      state.current.token = token;
      if (token) for (const w of state.current.waiters.splice(0)) w(token);
    };
    loadScript()
      .then((ts) => {
        if (cancelled || !box.current || !ts) return;
        widget.current = ts.render(box.current, {
          sitekey: siteKey,
          appearance: "interaction-only",
          theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
          language: locale,
          action: "scan",
          callback: settle,
          "expired-callback": () => settle(null),
          "error-callback": () => settle(null),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (widget.current !== null) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey, locale, active]);

  useImperativeHandle(ref, () => ({
    /** Resolves with a token, or null after `timeoutMs`. */
    token(timeoutMs = 15_000) {
      if (state.current.token) return Promise.resolve(state.current.token);
      return new Promise((resolve) => {
        const done = (t) => {
          clearTimeout(timer);
          resolve(t);
        };
        const timer = setTimeout(() => {
          state.current.waiters = state.current.waiters.filter((w) => w !== done);
          resolve(null);
        }, timeoutMs);
        state.current.waiters.push(done);
      });
    },
    reset() {
      state.current.token = null;
      if (widget.current !== null) window.turnstile?.reset(widget.current);
    },
  }));

  return <div ref={box} className="empty:hidden [&:has(iframe)]:mt-3" />;
}
