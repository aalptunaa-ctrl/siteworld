/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { Box, ChevronDown, RotateCcw, X } from "lucide-react";
import { Fragment, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/locale-store";
import { detectBrowser } from "@/lib/device/browser";
import { cn } from "@/lib/utils";

import { browserOrder, guideContent, WEBGL_TEST_URL } from "./guide-content.js";

const linkClass = "text-electric-300 underline underline-offset-2 hover:text-amber-400";

/** A step's text with {code}/{code2} shown as text to type, and {test} as a link. */
function rich(text, values) {
  return text.split(/(\{\w+\})/).map((part, i) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1];
    if (!key || values[key] === undefined) return <Fragment key={i}>{part}</Fragment>;
    if (key === "test")
      return (
        <a key={i} href={values.test} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {values.test.replace(/^https:\/\//, "")}
        </a>
      );
    return (
      <code
        key={i}
        className="rounded-xs border border-line-strong bg-night-950/60 px-1.5 py-0.5 font-mono text-[0.85em] break-all text-ink-50 select-all"
      >
        {values[key]}
      </code>
    );
  });
}

function currentBrowser() {
  if (typeof navigator === "undefined") return "chrome";
  const kind = detectBrowser(navigator.userAgent, { touch: navigator.maxTouchPoints > 1 });
  return kind === "other" ? "chrome" : kind;
}

/**
 * Explains why the city isn't in 3D and how to turn 3D on, step by step, for
 * the visitor's own browser (any other can be picked).
 * - "off": no WebGL 2 at all; the 2D map is showing.
 * - "failed": WebGL started but the 3D scene crashed; the 2D map is showing.
 * - "slow": 3D runs on a software renderer (hardware acceleration off).
 */
export function Enable3dHelp({ reason = "off" }) {
  const locale = useLocale();
  const t = guideContent[locale] ?? guideContent.en;
  const [browser, setBrowser] = useState(currentBrowser);
  const [open, setOpen] = useState(reason !== "slow");
  const [dismissed, setDismissed] = useState(false);
  const titleId = useId();
  const selectId = useId();
  if (dismissed) return null;

  const copy = t[reason];
  const compact = reason === "slow";

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "pointer-events-auto absolute left-1/2 z-40 w-[calc(100%-1.5rem)] -translate-x-1/2 overflow-y-auto rounded-md border border-amber-400/40 bg-night-900/95 p-4 shadow-lg backdrop-blur-md sm:p-5",
        compact
          ? "bottom-24 max-h-[60dvh] max-w-md"
          : "top-1/2 max-h-[calc(100dvh-2rem)] max-w-lg -translate-y-1/2",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-sm bg-amber-400/15 text-amber-400">
          <Box aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-base font-semibold text-ink-50">
            {copy.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-200">{copy.body}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={compact ? t.dismissSlow : t.dismiss}
          onClick={() => setDismissed(true)}
        >
          <X />
        </Button>
      </div>

      {compact ? (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? t.hideSteps : t.showSteps}
          <ChevronDown aria-hidden="true" className={cn("transition-transform", open && "rotate-180")} />
        </Button>
      ) : null}

      {open ? (
        <div className="mt-4">
          <label htmlFor={selectId} className="text-xs text-ink-400">
            {t.browser}
          </label>
          <select
            id={selectId}
            value={browser}
            onChange={(e) => setBrowser(e.target.value)}
            className="mt-1 block w-full rounded-sm border border-line-strong bg-night-900 px-3 py-2 text-sm text-ink-50"
          >
            {browserOrder.map((b) => (
              <option key={b} value={b}>
                {t.names[b]}
              </option>
            ))}
          </select>

          <ol className="mt-4 flex flex-col gap-3">
            {t.steps[browser].map(([text, code, code2], i) => (
              <li key={text} className="flex gap-3 text-sm leading-relaxed text-ink-200">
                <span className="tabular flex size-6 shrink-0 items-center justify-center rounded-full border border-line-strong font-mono text-xs text-amber-400">
                  {i + 1}
                </span>
                <span className="min-w-0">{rich(text, { code, code2 })}</span>
              </li>
            ))}
          </ol>

          <p className="mt-4 text-xs leading-relaxed text-ink-400">
            {rich(t.check, { test: WEBGL_TEST_URL })}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-400">{t.stillNot}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => window.location.reload()}>
              <RotateCcw aria-hidden="true" />
              {t.reload}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setDismissed(true)}>
              {compact ? t.dismissSlow : t.dismiss}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
