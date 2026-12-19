/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Ban,
  Box,
  Check,
  CircleSlash,
  FileWarning,
  Play,
  RotateCcw,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { StatusScreen } from "@/components/ui/status-screen";
import { routes } from "@/config/routes";
import { isAppError } from "@/lib/errors";
import { cn, formatNumber, shortUrl } from "@/lib/utils";
import { apiClient } from "@/services/api-client";
import { scanApi } from "@/services/scan-api";
import { z } from "zod";

import { AnalysisSummary } from "./analysis-summary";
import { FeaturedScans } from "./featured-scans";
import { FindingsExplorer } from "./findings-explorer";
import { ScanSkyline } from "./scan-skyline";
import { formatDateTime, stageSteps, statusLabel, statusTone } from "./scan-labels.js";
import { plural, useT } from "@/i18n/ui";

const TERMINAL = new Set(["completed", "failed", "cancelled"]);
const MAX_LOG = 40;
const MAX_BUILT = 900;

/**
 * Live scan screen. State comes from the API; live updates come from the
 * SSE stream (which replays from the last event after a reconnect), so a
 * reload or a dropped connection never loses progress.
 */
export function ScanProgress({ scanId }) {
  const t = useT();
  const queryClient = useQueryClient();
  const scanQuery = useQuery({
    queryKey: ["scan", scanId],
    queryFn: ({ signal }) => scanApi.get(scanId, signal),
    // A queued scan gets no events of its own; refresh its place in line.
    refetchInterval: (query) => (query.state.data?.status === "queued" ? 10_000 : false),
  });
  const [log, setLog] = useState([]);
  /** Pages read so far, in order, for the skyline (the stream replays them after a reload). */
  const [built, setBuilt] = useState([]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const refetchTimer = useRef(null);
  const status = scanQuery.data?.status;

  useEffect(() => {
    if (!status || TERMINAL.has(status)) return;
    const unsubscribe = scanApi.subscribe(scanId, (event) => {
      if (event.type.startsWith("page.") || event.type === "scan.limit" || event.type.startsWith("scan.")) {
        if (event.type !== "scan.progress")
          setLog((l) => [event, ...l.filter((x) => x.seq !== event.seq)].slice(0, MAX_LOG));
      }
      const page = event.payload;
      if (
        (event.type === "page.scanned" && page?.reason !== "not an HTML page") ||
        event.type === "page.failed"
      ) {
        setBuilt((b) =>
          b.some((x) => x.seq === event.seq)
            ? b
            : [
                ...b,
                {
                  seq: event.seq,
                  failed: event.type === "page.failed",
                  links: page?.links ?? 0,
                  depth: page?.depth ?? null,
                  at: performance.now(),
                },
              ].slice(-MAX_BUILT),
        );
      }
      // Coalesce refetches: at most one every 600 ms.
      if (!refetchTimer.current) {
        refetchTimer.current = setTimeout(() => {
          refetchTimer.current = null;
          queryClient.invalidateQueries({ queryKey: ["scan", scanId] });
        }, 600);
      }
      if (["scan.completed", "scan.failed", "scan.cancelled"].includes(event.type)) {
        queryClient.invalidateQueries({ queryKey: ["scan", scanId] });
        queryClient.invalidateQueries({ queryKey: ["scan-pages", scanId] });
        queryClient.invalidateQueries({ queryKey: ["scan-analysis", scanId] });
        queryClient.invalidateQueries({ queryKey: ["scan-findings", scanId] });
      }
    });
    return () => {
      unsubscribe();
      clearTimeout(refetchTimer.current);
      refetchTimer.current = null;
    };
  }, [scanId, status, queryClient]);

  if (scanQuery.isPending) return <Spinner label={t("Loading scan")} />;
  if (scanQuery.isError) {
    return (
      <StatusScreen
        title={t("This scan couldn't be loaded")}
        description={
          <p>{isAppError(scanQuery.error) ? t(scanQuery.error.message) : t("Try again in a moment.")}</p>
        }
        actions={
          <Button asChild>
            <Link href={routes.scan}>{t("Start a new scan")}</Link>
          </Button>
        }
      />
    );
  }

  const scan = scanQuery.data;
  const p = scan.progress;
  const running = scan.status === "running" || scan.status === "queued";
  const act = async (fn) => {
    setBusy(true);
    setActionError(null);
    try {
      const updated = await fn(scanId);
      queryClient.setQueryData(["scan", scanId], updated);
    } catch (e) {
      setActionError(isAppError(e) ? t(e.message) : t("That didn't work. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={statusTone[scan.status]}>{t(statusLabel[scan.status])}</Badge>
          <span className="text-xs text-ink-400">
            {t("Started {when}", { when: formatDateTime(scan.startedAt ?? scan.createdAt, t.locale) })}
          </span>
        </div>
        <h1 className="mt-3 text-3xl break-all sm:text-4xl">{scan.host}</h1>
        <p className="mt-1 font-mono text-sm break-all text-cyan-300">{scan.rootUrl ?? scan.requestedUrl}</p>

        {scan.status === "queued" && scan.queue ? (
          <QueueNotice queue={scan.queue} maxDurationMs={scan.limits.maxDurationMs} />
        ) : null}

        <Stepper stage={scan.stage} status={scan.status} />

        <div className="mt-6">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-night-800"
            role="progressbar"
            aria-label={t("Scan progress")}
            aria-busy={running}
            aria-valuetext={
              running ? t("{n} pages crawled", { n: p.processedPages }) : t(statusLabel[scan.status])
            }
          >
            {running ? (
              <div className="h-full w-1/3 animate-[sw-indeterminate_1.4s_ease-in-out_infinite] rounded-full bg-electric-500 motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-50" />
            ) : (
              <div
                className={cn("h-full w-full", scan.status === "completed" ? "bg-success" : "bg-night-600")}
              />
            )}
          </div>
          <p className="mt-2 text-xs text-ink-400">
            {running
              ? t(
                  "The total number of pages isn't known until the crawl finishes, so progress is shown as counts.",
                )
              : scan.status === "completed"
                ? t("Finished {when}.", { when: formatDateTime(scan.completedAt, t.locale) })
                : null}
          </p>
        </div>

        {running || built.length > 0 ? <ScanSkyline pages={built} running={running} /> : null}

        <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-5">
          <Counter label={t("Discovered")} value={p.discoveredPages} />
          <Counter label={t("Crawled")} value={p.processedPages} />
          <Counter
            label={t("Failed")}
            value={p.failedPages}
            tone={p.failedPages ? "text-danger" : undefined}
          />
          <Counter label={t("Skipped")} value={p.skippedPages} />
          <Counter label={t("Rendered (JS)")} value={p.renderedPages} />
        </dl>
        {running && p.currentUrl ? (
          <p className="mt-3 truncate font-mono text-xs text-ink-400" aria-live="polite">
            {t("Fetching {url}", { url: shortUrl(p.currentUrl, 80) })}
          </p>
        ) : null}
        {scan.error ? (
          <p
            className={cn(
              "mt-4 flex gap-2 rounded-sm border p-3 text-sm",
              scan.status === "failed" ? "border-danger/40 text-danger" : "border-warning/40 text-warning",
            )}
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t(scan.error)}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg" aria-disabled={p.processedPages === 0 || undefined}>
            <Link
              href={p.processedPages > 0 ? routes.world(scan.id) : "#"}
              onClick={(e) => p.processedPages === 0 && e.preventDefault()}
            >
              <Box aria-hidden="true" />
              {running ? t("Open the city so far") : t("Open the 3D city")}
            </Link>
          </Button>
          {running ? (
            <Button
              variant="secondary"
              size="lg"
              disabled={busy || scan.cancelRequested}
              onClick={() => act(scanApi.cancel)}
            >
              <Ban aria-hidden="true" />
              {scan.cancelRequested ? t("Stopping…") : t("Cancel scan")}
            </Button>
          ) : null}
          {scan.status === "cancelled" || scan.status === "failed" ? (
            <Button variant="secondary" size="lg" disabled={busy} onClick={() => act(scanApi.resume)}>
              <Play aria-hidden="true" />
              {t("Resume")}
            </Button>
          ) : null}
          <Button asChild variant="ghost" size="lg">
            <Link href={routes.scan}>
              <RotateCcw aria-hidden="true" />
              {t("New scan")}
            </Link>
          </Button>
        </div>
        {actionError ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {actionError}
          </p>
        ) : null}

        <AnalysisSummary scanId={scanId} running={running} />
        <FindingsExplorer scanId={scanId} running={running} />
        <PageTable scanId={scanId} status={scan.status} />
      </div>

      <aside className="flex flex-col gap-4">
        <Discovery scan={scan} />
        <section className="rounded-md border border-line bg-night-850/70 p-4" aria-labelledby="activity">
          <h2
            id="activity"
            className="mb-2 font-sans text-xs font-medium tracking-wider text-ink-400 uppercase"
          >
            {t("Live activity")}
          </h2>
          {log.length === 0 ? (
            <p className="text-sm text-ink-400">
              {running ? t("Waiting for the crawler…") : t("No live events — this scan has finished.")}
            </p>
          ) : (
            <ol className="flex max-h-[28rem] flex-col gap-1.5 overflow-y-auto" aria-live="polite">
              {log.map((e) => (
                <EventRow key={e.seq} event={e} />
              ))}
            </ol>
          )}
        </section>
      </aside>
    </div>
  );
}

/**
 * Shown while the scan waits for a free slot: its place in line, a rough
 * upper bound on the wait (every scan ahead running to its time limit) and
 * something to look at meanwhile.
 */
function QueueNotice({ queue, maxDurationMs = 300_000 }) {
  const t = useT();
  const { ahead, running, slots } = queue;
  const perScan = Math.max(1, Math.ceil(maxDurationMs / 60_000));
  const minutes = Math.ceil((ahead + running) / slots) * perScan;
  const startingNow = ahead === 0 && running < slots;
  return (
    <div className="mt-5 rounded-md border border-electric-400/40 bg-electric-500/10 p-4 text-sm">
      <p className="font-semibold text-ink-50">{t("You're in line")}</p>
      <p className="mt-1 text-ink-200">
        {startingNow
          ? t("Your scan is starting now.")
          : ahead === 0
            ? t(
                "Your scan is next. It starts as soon as a running scan finishes, within about {m} minutes.",
                {
                  m: minutes,
                },
              )
            : plural(
                t,
                ahead,
                "1 scan is ahead of yours. Yours should start within about {m} minutes.",
                "{n} scans are ahead of yours. Yours should start within about {m} minutes.",
                { m: minutes },
              )}
      </p>
      <p className="mt-2 text-ink-400">
        {t(
          "The demo runs a limited number of scans at once. You can leave this page: your scan runs without you, and this link keeps working.",
        )}
      </p>
      <FeaturedScans compact className="mt-3" />
    </div>
  );
}

function Stepper({ stage, status }) {
  const t = useT();
  const index = stageSteps.findIndex(([s]) => s === stage);
  const failed = status === "failed" || status === "cancelled";
  return (
    <ol className="mt-6 flex flex-wrap gap-x-4 gap-y-2" aria-label={t("Scan stages")}>
      {stageSteps.map(([key, label], i) => {
        const done = status === "completed" || (index > i && !failed);
        const current = !failed && index === i && status !== "completed";
        return (
          <li
            key={key}
            className={cn(
              "flex items-center gap-1.5 text-xs",
              done ? "text-success" : current ? "text-ink-50" : "text-ink-500",
            )}
            aria-current={current ? "step" : undefined}
          >
            {done ? (
              <Check aria-hidden="true" className="size-3.5" />
            ) : current ? (
              <Spinner label="" className="[&>span:first-child]:size-3.5" />
            ) : (
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
            )}
            {t(label)}
          </li>
        );
      })}
    </ol>
  );
}

function Counter({ label, value, tone }) {
  return (
    <div className="bg-night-850 px-3 py-3">
      <dt className="text-[10px] tracking-wider text-ink-400 uppercase">{label}</dt>
      <dd className={cn("tabular font-mono text-xl", tone)}>{formatNumber(value)}</dd>
    </div>
  );
}

function Discovery({ scan }) {
  const t = useT();
  const robots = scan.robots;
  const robotsText = !robots
    ? t("Not read yet.")
    : robots.state === "parsed"
      ? t(
          robots.crawlDelay
            ? "Read ({n} rules for SiteWorldBot, crawl-delay {d}s)."
            : "Read ({n} rules for SiteWorldBot).",
          {
            n: robots.rules?.length ?? 0,
            d: robots.crawlDelay,
          },
        )
      : robots.state === "missing"
        ? t("Not found (HTTP {status}) — no restrictions.", { status: robots.status })
        : t("Unreachable — only the start page is crawled, to be safe.");
  return (
    <section className="rounded-md border border-line bg-night-850/70 p-4" aria-labelledby="discovery">
      <h2 id="discovery" className="mb-2 font-sans text-xs font-medium tracking-wider text-ink-400 uppercase">
        {t("Discovery")}
      </h2>
      <dl className="flex flex-col gap-2 text-sm">
        <div>
          <dt className="text-ink-400">robots.txt</dt>
          <dd className="text-ink-200">{robotsText}</dd>
        </div>
        <div>
          <dt className="text-ink-400">{t("Sitemaps")}</dt>
          <dd className="text-ink-200">
            {!scan.sitemaps
              ? t("Not read yet.")
              : scan.sitemaps.files?.length
                ? t("{ok} of {n} read, {added} new URLs.", {
                    ok: scan.sitemaps.files.filter((f) => f.status === 200).length,
                    n: scan.sitemaps.files.length,
                    added: scan.sitemaps.added,
                  })
                : t("None found.")}
          </dd>
        </div>
        <div>
          <dt className="text-ink-400">{t("Limits")}</dt>
          <dd className="text-ink-200">
            {t("{pages} pages · depth {depth} · {min} min", {
              pages: scan.limits.maxPages,
              depth: scan.limits.maxDepth,
              min: Math.round(scan.limits.maxDurationMs / 60000),
            })}
          </dd>
        </div>
      </dl>
    </section>
  );
}

const eventIcon = {
  "page.scanned": Check,
  "page.failed": FileWarning,
  "page.skipped": CircleSlash,
  "page.discovered": Search,
};
function EventRow({ event }) {
  const t = useT();
  const Icon = eventIcon[event.type] ?? AlertTriangle;
  const p = event.payload;
  const text =
    event.type === "page.scanned"
      ? `${p.status} ${p.title ?? shortUrl(p.url, 60)}${p.rendered ? ` (${t("rendered")})` : ""}`
      : event.type === "page.failed"
        ? `${shortUrl(p.url, 50)} — ${t(p.reason)}`
        : event.type === "page.skipped"
          ? `${shortUrl(p.url, 50)} — ${t(p.reason)}`
          : event.type === "page.discovered"
            ? `${t("Found {url}", { url: shortUrl(p.url, 60) })}${p.via === "sitemap" ? ` (${t("sitemap")})` : ""}`
            : event.type === "scan.stage"
              ? t("Stage: {stage}", { stage: t(p.stage) })
              : event.type === "scan.limit"
                ? t(p.message)
                : event.type === "analysis.audit"
                  ? t("Auditing {kind} {i}/{n}: {url}", {
                      kind: t(p.kind),
                      i: p.index,
                      n: p.of,
                      url: shortUrl(p.url, 40),
                    })
                  : event.type === "analysis.rules"
                    ? t("Rules found {f} findings on {n} pages", { f: p.findings, n: p.pages })
                    : event.type === "analysis.audits-unavailable"
                      ? t(p.reason)
                      : t(event.type.replace("scan.", "Scan "));
  return (
    <li className="flex gap-2 text-xs">
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-3.5 shrink-0",
          event.type === "page.failed"
            ? "text-danger"
            : event.type === "page.scanned"
              ? "text-success"
              : "text-ink-400",
        )}
      />
      <span className="min-w-0 break-words text-ink-200">{text}</span>
    </li>
  );
}

const pageRows = z.array(
  z
    .object({
      id: z.string(),
      url: z.string(),
      statusCode: z.number().nullable(),
      title: z.string().nullable(),
      depth: z.number().nullable(),
      via: z.string(),
      isHtml: z.boolean(),
      rendered: z.boolean(),
      wordCount: z.number().nullable(),
      error: z.string().nullable(),
    })
    .passthrough(),
);

function PageTable({ scanId, status }) {
  const t = useT();
  const query = useQuery({
    queryKey: ["scan-pages", scanId],
    queryFn: ({ signal }) =>
      apiClient.request(`scans/${encodeURIComponent(scanId)}/pages`, pageRows, { signal }),
    refetchInterval: TERMINAL.has(status) ? false : 4000,
  });
  if (!query.data?.length) return null;
  return (
    <section className="mt-10" aria-labelledby="pages-heading">
      <h2 id="pages-heading" className="mb-3 text-lg">
        {t("Pages ({n})", { n: query.data.length })}
      </h2>
      <div className="overflow-x-auto rounded-md border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-night-850 text-[11px] tracking-wider text-ink-400 uppercase">
            <tr>
              <th className="px-3 py-2 font-medium">{t("Status")}</th>
              <th className="px-3 py-2 font-medium">{t("Page")}</th>
              <th className="px-3 py-2 font-medium">{t("Depth")}</th>
              <th className="px-3 py-2 font-medium">{t("Found via")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("Words")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {query.data.slice(0, 200).map((page) => (
              <tr key={page.id} className="bg-night-900/60">
                <td
                  className={cn(
                    "tabular px-3 py-2 font-mono",
                    page.statusCode === null || page.statusCode >= 400 ? "text-danger" : "text-ink-200",
                  )}
                >
                  {page.statusCode ?? "—"}
                </td>
                <td className="max-w-0 px-3 py-2">
                  <span className="block truncate text-ink-50">
                    {page.title ?? (page.isHtml ? t("Untitled") : t(page.error ?? "Not an HTML page"))}
                  </span>
                  <span className="block truncate font-mono text-xs text-cyan-300/80">
                    {shortUrl(page.url, 70)}
                  </span>
                </td>
                <td className="tabular px-3 py-2 font-mono text-ink-400">{page.depth ?? "—"}</td>
                <td className="px-3 py-2 text-xs text-ink-400">
                  {t(page.via)}
                  {page.rendered ? " · JS" : ""}
                </td>
                <td className="tabular px-3 py-2 text-right font-mono text-ink-400">
                  {page.wordCount ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
