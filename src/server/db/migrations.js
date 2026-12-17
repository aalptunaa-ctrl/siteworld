/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Schema migrations, applied in order and recorded in `schema_version`.
 * Append new migrations; never edit applied ones.
 *
 * Everything a scan produces (pages, links, frontier, events) is keyed by
 * scan id, so results of different scans of the same project never mix.
 */
export const migrations = [
  /* 1 — projects, scans, pages, links, frontier, events, jobs */ `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    root_url TEXT NOT NULL,
    host TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE scans (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    status TEXT NOT NULL,              -- queued | running | completed | failed | cancelled
    stage TEXT NOT NULL,               -- see types/scan.js scanStages
    requested_url TEXT NOT NULL,
    root_url TEXT,                     -- after redirects
    limits_json TEXT NOT NULL,
    discovered INTEGER NOT NULL DEFAULT 0,
    crawled INTEGER NOT NULL DEFAULT 0,
    failed INTEGER NOT NULL DEFAULT 0,
    skipped INTEGER NOT NULL DEFAULT 0,
    rendered INTEGER NOT NULL DEFAULT 0,
    current_url TEXT,
    robots_json TEXT,
    sitemaps_json TEXT,
    error TEXT,
    cancel_requested INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    started_at TEXT,
    completed_at TEXT,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX scans_project ON scans(project_id, created_at);
  CREATE INDEX scans_status ON scans(status);

  CREATE TABLE pages (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    url TEXT NOT NULL,                 -- URL as requested
    normalized_url TEXT NOT NULL,      -- final URL, normalized (identity within the scan)
    final_url TEXT NOT NULL,
    status_code INTEGER,
    content_type TEXT,
    content_encoding TEXT,
    redirect_chain_json TEXT,
    depth INTEGER,
    discovered_via TEXT NOT NULL,      -- seed | link | sitemap | redirect
    is_html INTEGER NOT NULL DEFAULT 0,
    rendered INTEGER NOT NULL DEFAULT 0,
    render_reason TEXT,
    title TEXT,
    description TEXT,
    canonical_url TEXT,
    lang TEXT,
    meta_robots TEXT,
    word_count INTEGER,
    heading_count INTEGER,
    h1_count INTEGER,
    image_count INTEGER,
    images_missing_alt INTEGER,
    internal_links INTEGER,
    external_links INTEGER,
    structured_data_count INTEGER,
    response_ms INTEGER,
    ttfb_ms INTEGER,
    bytes INTEGER,
    truncated INTEGER NOT NULL DEFAULT 0,
    content_hash TEXT,
    headings_json TEXT,
    sections_json TEXT,
    meta_json TEXT,
    error TEXT,
    fetched_at TEXT NOT NULL,
    UNIQUE (scan_id, normalized_url)
  );
  CREATE INDEX pages_scan ON pages(scan_id);

  CREATE TABLE links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    source_page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    ordinal INTEGER NOT NULL,
    target_url TEXT NOT NULL,
    target_normalized TEXT,
    is_internal INTEGER NOT NULL,
    anchor TEXT,
    rel TEXT,
    link_type TEXT NOT NULL,
    nofollow INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX links_scan ON links(scan_id);
  CREATE INDEX links_source ON links(source_page_id);

  -- Crawl frontier, persisted so an interrupted scan resumes where it stopped.
  CREATE TABLE frontier (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    normalized_url TEXT NOT NULL,
    url TEXT NOT NULL,
    depth INTEGER NOT NULL,
    via TEXT NOT NULL,                 -- seed | link | sitemap
    status TEXT NOT NULL,              -- queued | done | skipped | failed
    reason TEXT,
    resolved_url TEXT,                 -- normalized final URL after redirects
    UNIQUE (scan_id, normalized_url)
  );
  CREATE INDEX frontier_next ON frontier(scan_id, status, depth, seq);

  -- Ordered scan events for live progress (SSE) and reconnect replay.
  CREATE TABLE scan_events (
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    at TEXT NOT NULL,
    PRIMARY KEY (scan_id, seq)
  );

  -- Background jobs. Persisted: a restart re-queues jobs that were running.
  CREATE TABLE jobs (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL,              -- queued | running | done | failed | cancelled
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    run_after TEXT NOT NULL,
    dedupe_key TEXT UNIQUE,
    last_error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX jobs_next ON jobs(status, run_after);
  `,
  /* 2 — analysis: findings with evidence, metrics, sitemap membership */ `
  CREATE TABLE findings (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    page_id TEXT REFERENCES pages(id) ON DELETE CASCADE,  -- null for site-level findings
    category TEXT NOT NULL,            -- technical | seo | performance | accessibility
    rule_id TEXT NOT NULL,
    severity TEXT NOT NULL,            -- critical | serious | moderate | minor
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    recommendation TEXT,
    evidence_json TEXT,
    source TEXT NOT NULL,              -- measured | rule | estimate
    detected_by TEXT NOT NULL,         -- rule | axe-core | browser-lab
    confidence REAL NOT NULL,
    needs_review INTEGER NOT NULL DEFAULT 0,
    wcag_json TEXT,
    fingerprint TEXT NOT NULL,         -- stable across scans: rule + URL + selector
    created_at TEXT NOT NULL
  );
  CREATE INDEX findings_scan ON findings(scan_id, category, severity);
  CREATE INDEX findings_page ON findings(page_id);

  CREATE TABLE metrics (
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    page_id TEXT REFERENCES pages(id) ON DELETE CASCADE,  -- null for site-level metrics and scores
    key TEXT NOT NULL,
    device TEXT NOT NULL DEFAULT '',   -- '' | desktop | mobile
    value REAL,                        -- null when unavailable
    unit TEXT,
    status TEXT NOT NULL,              -- measured | estimated | unavailable
    source TEXT NOT NULL,
    reason TEXT,
    details_json TEXT,
    measured_at TEXT NOT NULL
  );
  CREATE INDEX metrics_scan ON metrics(scan_id, key);
  CREATE INDEX metrics_page ON metrics(page_id);

  CREATE TABLE sitemap_urls (
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    normalized_url TEXT NOT NULL,
    PRIMARY KEY (scan_id, normalized_url)
  );
  `,
  /* 3 — artifacts: screenshots and other files produced by analysis (files on disk, rows here) */ `
  CREATE TABLE artifacts (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    page_id TEXT REFERENCES pages(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,                -- screenshot
    viewport TEXT,                     -- viewport id (see analysis/browser-audits.js VIEWPORTS)
    width INTEGER,
    height INTEGER,
    mime TEXT NOT NULL,
    bytes INTEGER NOT NULL,
    path TEXT NOT NULL,                -- relative to the artifact root; never taken from user input
    created_at TEXT NOT NULL
  );
  CREATE INDEX artifacts_scan ON artifacts(scan_id, page_id);
  `,
  /* 4 — page content models for the building interiors (rendered-DOM extraction, on demand) */ `
  CREATE TABLE page_contents (
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    status TEXT NOT NULL,              -- queued | running | ready | failed
    version INTEGER NOT NULL,
    model_json TEXT,
    error TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (scan_id, page_id)
  );
  `,
  /* 5 — on-demand billboard snapshots: capture status per page (the image itself is an artifact) */ `
  CREATE TABLE page_thumbnails (
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    status TEXT NOT NULL,              -- queued | running | failed (ready = a thumbnail artifact exists)
    error TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (scan_id, page_id)
  );
  `,
  /* 6 — public demo: scans started per (hashed) client address, for the daily quota */ `
  CREATE TABLE demo_scan_log (
    client_hash TEXT NOT NULL,         -- salted SHA-256 of the client address, never the address itself
    created_at TEXT NOT NULL
  );
  CREATE INDEX demo_scan_log_client ON demo_scan_log(client_hash, created_at);
  CREATE INDEX demo_scan_log_time ON demo_scan_log(created_at);
  CREATE INDEX scans_created ON scans(created_at);
  `,
  /* 7 — the operator's stats page: the browser that started each scan (its user agent, never its address); deleted with the scan */ `
  CREATE TABLE scan_requests (
    scan_id TEXT PRIMARY KEY REFERENCES scans(id) ON DELETE CASCADE,
    user_agent TEXT,
    created_at TEXT NOT NULL
  );
  `,
  /* 8 — stats page: language, approximate location (Cloudflare) and the page a scan was started from */ `
  ALTER TABLE scan_requests ADD COLUMN country TEXT;
  ALTER TABLE scan_requests ADD COLUMN region TEXT;
  ALTER TABLE scan_requests ADD COLUMN city TEXT;
  ALTER TABLE scan_requests ADD COLUMN timezone TEXT;
  ALTER TABLE scan_requests ADD COLUMN language TEXT;
  ALTER TABLE scan_requests ADD COLUMN referrer TEXT;
  `,
];
