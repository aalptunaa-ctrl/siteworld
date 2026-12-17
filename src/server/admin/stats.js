/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { getDb } from "../db/index.js";

/**
 * What the operator's stats page shows: every scan still stored (the demo
 * deletes them after the retention period), who-agnostic — the browser that
 * started it, never the address.
 */

/** A short, readable label for a user-agent string: browser, system, device. */
export function describeUserAgent(ua) {
  if (!ua) return { browser: "—", os: "—", device: "—", bot: false };
  const s = String(ua);
  const bot = /bot|crawl|spider|curl|wget|python|httpclient|axios|node-fetch|go-http|java\/|headless|postman|insomnia/i.test(s);
  const version = (re) => re.exec(s)?.[1]?.split(".")[0];
  let browser = "Other";
  if (/Edg\//.test(s)) browser = `Edge ${version(/Edg\/([\d.]+)/)}`;
  else if (/OPR\/|Opera/.test(s)) browser = `Opera ${version(/OPR\/([\d.]+)/) ?? ""}`.trim();
  else if (/SamsungBrowser\//.test(s)) browser = `Samsung Internet ${version(/SamsungBrowser\/([\d.]+)/)}`;
  else if (/YaBrowser\//.test(s)) browser = `Yandex ${version(/YaBrowser\/([\d.]+)/)}`;
  else if (/Firefox\//.test(s)) browser = `Firefox ${version(/Firefox\/([\d.]+)/)}`;
  else if (/HeadlessChrome\//.test(s)) browser = `Headless Chrome ${version(/HeadlessChrome\/([\d.]+)/)}`;
  else if (/CriOS\//.test(s)) browser = `Chrome ${version(/CriOS\/([\d.]+)/)}`;
  else if (/Chrome\//.test(s)) browser = `Chrome ${version(/Chrome\/([\d.]+)/)}`;
  else if (/Safari\//.test(s) && /Version\//.test(s)) browser = `Safari ${version(/Version\/([\d.]+)/)}`;
  else if (bot) browser = s.split(/[\s/;(]/)[0] || "Bot";

  let os = "Other";
  if (/iPhone|iPad|iPod/.test(s)) os = `iOS ${(/OS (\d+)[_\d]*/.exec(s)?.[1] ?? "").trim()}`.trim();
  else if (/Android/.test(s)) os = `Android ${/Android ([\d.]+)/.exec(s)?.[1]?.split(".")[0] ?? ""}`.trim();
  else if (/Windows NT/.test(s)) os = "Windows";
  else if (/Mac OS X|Macintosh/.test(s)) os = "macOS";
  else if (/CrOS/.test(s)) os = "ChromeOS";
  else if (/Linux/.test(s)) os = "Linux";

  const device = bot ? "Bot" : /iPad|Tablet/.test(s) ? "Tablet" : /Mobi|iPhone|Android/.test(s) ? "Phone" : "Desktop";
  return { browser, os, device, bot };
}

const DAY_MS = 24 * 3600_000;
/** "YYYY-MM-DD" of an ISO time, in Istanbul. */
const istanbulDay = (iso) => new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 10);

export function scanStats({ db = getDb(), nowMs = Date.now() } = {}) {
  const rows = db
    .prepare(
      `SELECT s.id, s.status, s.requested_url, s.crawled, s.failed, s.error, s.created_at, s.started_at, s.completed_at,
              p.host, r.user_agent, r.country, r.region, r.city, r.timezone, r.language, r.referrer
         FROM scans s
         JOIN projects p ON p.id = s.project_id
         LEFT JOIN scan_requests r ON r.scan_id = s.id
        ORDER BY s.created_at DESC
        LIMIT 2000`,
    )
    .all();

  const scans = rows.map((r) => ({
    id: r.id,
    host: r.host,
    url: r.requested_url,
    status: r.status,
    pages: r.crawled,
    error: r.error,
    createdAt: r.created_at,
    seconds:
      r.started_at && r.completed_at
        ? Math.max(0, Math.round((Date.parse(r.completed_at) - Date.parse(r.started_at)) / 1000))
        : null,
    userAgent: r.user_agent,
    agent: describeUserAgent(r.user_agent),
    country: r.country,
    region: r.region,
    city: r.city,
    timezone: r.timezone,
    language: r.language,
    referrer: r.referrer,
  }));

  const since = (ms) => scans.filter((s) => nowMs - Date.parse(s.createdAt) < ms).length;
  const byStatus = {};
  for (const s of scans) byStatus[s.status] = (byStatus[s.status] ?? 0) + 1;

  const hostCounts = new Map();
  for (const s of scans) hostCounts.set(s.host, (hostCounts.get(s.host) ?? 0) + 1);
  const topHosts = [...hostCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);

  const browserCounts = new Map();
  for (const s of scans.filter((x) => x.userAgent)) {
    const key = `${s.agent.browser.replace(/ \d+$/, "")} · ${s.agent.os.replace(/ \d+$/, "")}`;
    browserCounts.set(key, (browserCounts.get(key) ?? 0) + 1);
  }
  const topBrowsers = [...browserCounts].sort((a, b) => b[1] - a[1]).slice(0, 8);

  const countryCounts = new Map();
  for (const s of scans.filter((x) => x.country)) countryCounts.set(s.country, (countryCounts.get(s.country) ?? 0) + 1);
  const topCountries = [...countryCounts].sort((a, b) => b[1] - a[1]).slice(0, 8);

  // the last 14 days, oldest first, including empty days
  const days = [];
  for (let i = 13; i >= 0; i--) days.push([istanbulDay(new Date(nowMs - i * DAY_MS).toISOString()), 0]);
  const dayIndex = new Map(days.map(([d], i) => [d, i]));
  for (const s of scans) {
    const i = dayIndex.get(istanbulDay(s.createdAt));
    if (i !== undefined) days[i][1]++;
  }

  return {
    total: scans.length,
    last24h: since(DAY_MS),
    last7d: since(7 * DAY_MS),
    uniqueHosts: hostCounts.size,
    byStatus,
    topHosts,
    topBrowsers,
    topCountries,
    days,
    oldest: scans.at(-1)?.createdAt ?? null,
    scans,
  };
}
