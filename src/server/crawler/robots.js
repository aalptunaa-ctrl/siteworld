/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * robots.txt per RFC 9309: groups by user-agent, the most specific matching
 * group applies (else "*"), longest matching rule wins, Allow wins ties,
 * `*` and `$` wildcards. Crawl-delay (non-standard) and Sitemap lines are
 * read too.
 */
export function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  let current = null;
  let lastWasAgent = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [], crawlDelay: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (key === "sitemap") {
      if (value) sitemaps.push(value);
      continue;
    }
    if (!current) continue;
    if (key === "allow" || key === "disallow") {
      current.rules.push({ allow: key === "allow", pattern: value });
    } else if (key === "crawl-delay") {
      const n = Number.parseFloat(value);
      if (Number.isFinite(n) && n >= 0) current.crawlDelay = n;
    }
  }
  return { groups, sitemaps };
}

/** Pick the group for `token` (e.g. "SiteWorldBot"): exact product match first, then "*". */
export function groupFor(parsed, token) {
  const t = token.toLowerCase();
  const specific = parsed.groups.filter((g) => g.agents.some((a) => a !== "*" && t.includes(a)));
  if (specific.length > 0) return mergeGroups(specific);
  const star = parsed.groups.filter((g) => g.agents.includes("*"));
  return star.length > 0 ? mergeGroups(star) : { rules: [], crawlDelay: null };
}

function mergeGroups(groups) {
  return {
    rules: groups.flatMap((g) => g.rules),
    crawlDelay: groups.map((g) => g.crawlDelay).find((d) => d !== null) ?? null,
  };
}

/** Is `pathAndQuery` allowed under `group`? */
export function isAllowed(group, pathAndQuery) {
  let best = null;
  for (const rule of group.rules) {
    if (rule.pattern === "") continue; // "Disallow:" (empty) allows everything
    if (!matches(rule.pattern, pathAndQuery)) continue;
    const specificity = rule.pattern.replace(/\*/g, "").length;
    if (!best || specificity > best.specificity || (specificity === best.specificity && rule.allow)) {
      best = { allow: rule.allow, specificity };
    }
  }
  return best ? best.allow : true;
}

const patternCache = new Map();
function matches(pattern, path) {
  let re = patternCache.get(pattern);
  if (!re) {
    const anchored = pattern.endsWith("$");
    const body = (anchored ? pattern.slice(0, -1) : pattern)
      .split("*")
      .map((part) => encodePath(part).replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    re = new RegExp(`^${body}${anchored ? "$" : ""}`);
    patternCache.set(pattern, re);
  }
  return re.test(encodePath(path));
}

/** Compare paths in a consistent percent-encoding. */
function encodePath(p) {
  try {
    return encodeURI(decodeURI(p));
  } catch {
    return p;
  }
}

/**
 * Policy when robots.txt can't be read: 4xx → no restrictions (RFC 9309
 * §2.3.1.3); 5xx or network failure → crawl nothing but the start page.
 */
export function robotsFromResponse(status, text) {
  if (status >= 200 && status < 300) return { state: "parsed", ...parseRobots(text) };
  if (status >= 400 && status < 500) return { state: "missing", groups: [], sitemaps: [] };
  return {
    state: "unreachable",
    groups: [{ agents: ["*"], rules: [{ allow: false, pattern: "/" }], crawlDelay: null }],
    sitemaps: [],
  };
}
