/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { ArrowRight, Globe } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { routes } from "@/config/routes";
import { getDictionary } from "@/i18n/dictionaries";
import { useLocale } from "@/i18n/locale-store";
import { isAppError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { scanApi } from "@/services/scan-api";

import { rememberScan } from "./my-scans.js";
import { Turnstile } from "./turnstile.jsx";
import { usePublicConfig } from "./use-public-config.js";
import { validateWebsiteUrl } from "./validate-url.js";

/**
 * URL entry: validates in the browser, then starts a real scan on the server.
 * Copy comes from the active product language; landing pages pass `labels`
 * for their own URL's language.
 */
export function UrlForm({ defaultValue = "", size = "lg", className, autoFocus = false, labels }) {
  const locale = useLocale();
  const l = { ...getDictionary(labels ? "en" : locale).urlForm, ...labels };
  const say = (message) => l.errors[message] ?? message;
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState(null);
  const [existing, setExisting] = useState(null);
  const [pending, setPending] = useState(false);
  // The bot check loads on the first keystroke (or on submit), not with the page.
  const [botActive, setBotActive] = useState(false);
  const errorId = useId();
  const inputId = useId();
  const bot = useRef(null);
  const config = usePublicConfig().data;
  const siteKey = config?.turnstileSiteKey ?? null;
  const paused = config ? !config.scansEnabled : false;

  const onSubmit = async (event) => {
    event.preventDefault();
    const result = validateWebsiteUrl(value);
    if (!result.ok) {
      setError(say(result.error));
      return;
    }
    setError(null);
    setExisting(null);
    setPending(true);
    try {
      let turnstileToken;
      if (siteKey) {
        setBotActive(true);
        turnstileToken = await bot.current?.token();
        if (!turnstileToken) {
          setPending(false);
          setError(say("Please complete the bot check and try again."));
          return;
        }
      }
      const scan = await scanApi.start(result.url, { turnstileToken });
      rememberScan(scan.id);
      router.push(routes.scanProgress(scan.id));
    } catch (e) {
      bot.current?.reset();
      setPending(false);
      setError(isAppError(e) ? say(e.message) : l.failed);
      const running = isAppError(e) ? e.fields?.scanId?.[0] : null;
      if (running) setExisting(running);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className={cn("w-full", className)}>
      <label htmlFor={inputId} className="sr-only">
        {l.label}
      </label>
      <div
        className={cn(
          "glass flex items-center gap-2 rounded-md border p-1.5 shadow-lg transition-[border-color,box-shadow] focus-within:border-electric-400 focus-within:shadow-glow",
          error ? "border-danger" : "border-line-strong",
        )}
      >
        <Globe aria-hidden="true" className="ml-2 size-5 shrink-0 text-ink-400" />
        <input
          id={inputId}
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder={l.placeholder}
          value={value}
          disabled={pending || paused}
          onChange={(e) => {
            setValue(e.target.value);
            setBotActive(true);
            if (error) setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "min-w-0 flex-1 bg-transparent text-ink-50 placeholder:text-ink-400 focus:outline-none",
            size === "lg" ? "h-11 text-base" : "h-9 text-sm",
          )}
        />
        <Button
          type="submit"
          size={size === "lg" ? "lg" : "md"}
          className="shrink-0"
          disabled={pending || paused}
        >
          {pending ? <Spinner label={l.spinner} /> : null}
          <span className="hidden sm:inline">{pending ? l.starting : l.submit}</span>
          <span className="sm:hidden">{pending ? l.startingShort : l.submitShort}</span>
          {pending ? null : <ArrowRight aria-hidden="true" />}
        </Button>
      </div>
      {siteKey ? <Turnstile ref={bot} siteKey={siteKey} locale={locale} active={botActive} /> : null}
      <p id={errorId} role="alert" className="mt-2 min-h-5 text-sm text-danger">
        {paused
          ? say("Scanning is paused on this demo right now. You can still explore the demo city.")
          : error}{" "}
        {existing ? (
          <Link
            href={routes.scanProgress(existing)}
            className="text-electric-300 underline underline-offset-2"
          >
            {l.openRunning}
          </Link>
        ) : null}
      </p>
    </form>
  );
}
