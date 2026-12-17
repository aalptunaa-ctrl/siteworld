/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { adminConfig, safeEqual, SESSION_COOKIE, verifySession } from "@/server/admin/auth.js";
import { scanStats } from "@/server/admin/stats.js";
import { serverEnv } from "@/server/env.js";

/**
 * The operator's stats page (Turkish, for one reader): which sites were
 * scanned, when, how it went, and from which browser. src/proxy.js has
 * already answered 404 for every other path under /ops.
 */

export default function OpsPage({ params, searchParams }) {
  return (
    <Suspense fallback={null}>
      <Ops params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Ops({ params, searchParams }) {
  await connection();
  const { key } = await params;
  const config = adminConfig();
  if (!config || !safeEqual(key, config.path)) notFound();
  const action = `/ops/${config.path}/session`;
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!verifySession(config, session)) {
    const { e } = await searchParams;
    return <SignIn action={action} error={e} />;
  }
  return <Dashboard action={action} stats={scanStats()} />;
}

// ── Sign in ────────────────────────────────────────────────────────────────

const errors = {
  1: "Şifre doğru değil.",
  wait: "Çok fazla deneme. 15 dakika sonra tekrar deneyin.",
};

function SignIn({ action, error }) {
  const message = errors[error];
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form method="post" action={action} className="w-full max-w-sm rounded-md border border-line bg-night-850 p-6 shadow-lg">
        <p lang="en" className="font-mono text-xs tracking-wider text-ink-400 uppercase">SiteWorld · Ops</p>
        <h1 className="mt-2 text-xl font-semibold">Giriş</h1>
        <label htmlFor="password" className="mt-6 block text-sm text-ink-200">
          Şifre
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          maxLength={1024}
          aria-invalid={message ? "true" : undefined}
          aria-describedby={message ? "error" : undefined}
          className="mt-2 h-11 w-full rounded-sm border border-input bg-night-800/70 px-3 text-sm text-ink-50 focus-visible:border-electric-400 focus-visible:ring-3 focus-visible:ring-electric-500/25 focus-visible:outline-none aria-invalid:border-danger"
        />
        {message && (
          <p id="error" role="alert" className="mt-3 text-sm text-danger">
            {message}
          </p>
        )}
        <button
          type="submit"
          className="mt-5 h-11 w-full rounded-sm bg-electric-500 text-sm font-medium text-white transition-colors hover:bg-electric-400"
        >
          Giriş yap
        </button>
      </form>
    </main>
  );
}

// ── Dashboard ──────────────────────────────────────────────────────────────

const when = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const statusLabel = {
  completed: ["tamamlandı", "text-success border-success/40"],
  failed: ["başarısız", "text-danger border-danger/40"],
  cancelled: ["iptal", "text-ink-200 border-line-strong"],
  running: ["çalışıyor", "text-electric-300 border-electric-400/40"],
  queued: ["sırada", "text-ink-200 border-line-strong"],
};
const duration = (s) => (s === null ? "—" : s < 60 ? `${s} sn` : `${Math.floor(s / 60)} dk ${s % 60} sn`);

function Dashboard({ action, stats }) {
  const featured = new Set(serverEnv().SITEWORLD_FEATURED_SCANS);
  const retention = serverEnv().SITEWORLD_RETENTION_DAYS;
  const maxDay = Math.max(1, ...stats.days.map(([, n]) => n));
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p lang="en" className="font-mono text-xs tracking-wider text-ink-400 uppercase">SiteWorld · Ops</p>
          <h1 className="mt-1 text-2xl font-semibold">Taramalar</h1>
          <p className="mt-1 text-sm text-ink-400">
            Saatler İstanbul saati.{" "}
            {retention > 0
              ? `Taramalar ${retention} gün saklanır, örnek şehirler hiç silinmez.`
              : "Taramalar silinmeden saklanıyor."}{" "}
            Tarayıcı bilgisi bu özellik eklendikten sonra başlatılan taramalarda var.
          </p>
        </div>
        <form method="post" action={action}>
          <input type="hidden" name="intent" value="logout" />
          <button
            type="submit"
            className="h-9 rounded-sm border border-line-strong px-4 text-sm text-ink-200 transition-colors hover:bg-night-800"
          >
            Çıkış
          </button>
        </form>
      </header>

      <section aria-label="Özet" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Kayıtlı tarama" value={stats.total} />
        <Stat label="Son 24 saat" value={stats.last24h} />
        <Stat label="Son 7 gün" value={stats.last7d} />
        <Stat label="Farklı site" value={stats.uniqueHosts} />
        <Stat label="Tamamlanan" value={stats.byStatus.completed ?? 0} tone="text-success" />
        <Stat label="Başarısız" value={stats.byStatus.failed ?? 0} tone="text-danger" />
      </section>

      <section className="mt-6 grid gap-3 lg:grid-cols-3">
        <Panel title="Son 14 gün" className="lg:col-span-1">
          <ol className="flex h-32 items-end gap-1" aria-label="Günlük tarama sayısı">
            {stats.days.map(([day, n]) => (
              <li key={day} className="flex flex-1 flex-col items-center gap-1" title={`${day}: ${n}`}>
                <span className="font-mono text-[10px] text-ink-400">{n || ""}</span>
                <span
                  className="w-full rounded-t-sm bg-electric-500/70"
                  style={{ height: `${Math.max(n ? 6 : 2, (n / maxDay) * 88)}px`, opacity: n ? 1 : 0.25 }}
                />
                <span className="font-mono text-[9px] text-ink-500">{day.slice(8)}</span>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="En çok taranan siteler">
          <Ranking rows={stats.topHosts} empty="Henüz tarama yok." />
        </Panel>
        <Panel title="Tarayıcılar">
          <Ranking rows={stats.topBrowsers} empty="Henüz tarayıcı bilgisi olan tarama yok." />
        </Panel>
      </section>

      <section className="mt-6 overflow-hidden rounded-md border border-line bg-night-850">
        <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">Tüm taramalar ({stats.total})</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="font-mono text-[11px] tracking-wider text-ink-400 uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-2 font-normal">Zaman</th>
                <th className="px-4 py-2 font-normal">Site</th>
                <th className="px-4 py-2 font-normal">Durum</th>
                <th className="px-4 py-2 text-right font-normal">Sayfa</th>
                <th className="px-4 py-2 text-right font-normal">Süre</th>
                <th className="px-4 py-2 font-normal">Tarayıcı · sistem · cihaz</th>
              </tr>
            </thead>
            <tbody>
              {stats.scans.map((s) => {
                const [label, tone] = statusLabel[s.status] ?? [s.status, "text-ink-200 border-line"];
                return (
                  <tr key={s.id} className="border-b border-line/60 align-top last:border-0 hover:bg-night-800/50">
                    <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap text-ink-200">
                      {when.format(new Date(s.createdAt))}
                    </td>
                    <td className="px-4 py-2.5">
                      <a href={`/scan/${s.id}`} className="font-medium text-ink-50 hover:text-electric-300 hover:underline">
                        {s.host}
                      </a>
                      {featured.has(s.id) && (
                        <span className="ml-2 rounded-xs border border-line-strong px-1.5 py-0.5 font-mono text-[10px] text-ink-400">
                          örnek
                        </span>
                      )}
                      <p className="max-w-[260px] truncate font-mono text-[11px] text-ink-500" title={s.url}>
                        {s.url}
                      </p>
                      {s.error && (
                        <p className="max-w-[260px] truncate text-xs text-danger/90" title={s.error}>
                          {s.error}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full border px-2 py-0.5 text-xs whitespace-nowrap ${tone}`}>{label}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs">{s.pages}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs whitespace-nowrap text-ink-200">
                      {duration(s.seconds)}
                    </td>
                    <td className="px-4 py-2.5">
                      {s.userAgent ? (
                        <details>
                          <summary className="cursor-pointer text-xs text-ink-200">
                            {s.agent.browser} · {s.agent.os} · {s.agent.device}
                            {s.agent.bot && <span className="ml-1 text-warning">(otomatik)</span>}
                          </summary>
                          <p className="mt-1 max-w-[340px] font-mono text-[11px] break-all text-ink-400">{s.userAgent}</p>
                        </details>
                      ) : (
                        <span className="text-xs text-ink-500">kayıt yok</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value, tone = "text-ink-50" }) {
  return (
    <div className="rounded-md border border-line bg-night-850 px-4 py-3">
      <p className="text-xs text-ink-400">{label}</p>
      <p className={`mt-1 font-mono text-2xl ${tone}`}>{value}</p>
    </div>
  );
}

function Panel({ title, className = "", children }) {
  return (
    <section className={`rounded-md border border-line bg-night-850 p-4 ${className}`}>
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Ranking({ rows, empty }) {
  if (!rows.length) return <p className="text-sm text-ink-400">{empty}</p>;
  const max = rows[0][1];
  return (
    <ol className="space-y-1.5">
      {rows.map(([name, n]) => (
        <li key={name} className="relative flex justify-between gap-3 overflow-hidden rounded-xs px-2 py-1 text-sm">
          <span className="absolute inset-y-0 left-0 bg-electric-500/12" style={{ width: `${(n / max) * 100}%` }} />
          <span className="relative truncate">{name}</span>
          <span className="relative font-mono text-xs text-ink-200">{n}</span>
        </li>
      ))}
    </ol>
  );
}
