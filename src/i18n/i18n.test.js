/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { RULES } from "@/server/analysis/catalog.js";

import { AXE_TR, localizeFinding, RULES_TR } from "./rules-tr.js";
import { translate } from "./ui.js";
import { uiTr } from "./ui-tr.js";

const require = createRequire(import.meta.url);

/** Every literal passed to t(…) or wrapped in <T>…</T> in the source tree. */
function sourceKeys() {
  const files = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = path.join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(jsx?|mjs)$/.test(f) && !/\.test\./.test(f)) files.push(p);
    }
  };
  walk(path.resolve("src"));
  const keys = new Set();
  for (const file of files) {
    const s = readFileSync(file, "utf8");
    const re = /\bt\(/g;
    let m;
    while ((m = re.exec(s))) {
      let depth = 1;
      for (let i = m.index + 2; i < s.length && depth > 0; i++) {
        const c = s[i];
        if (c === '"') {
          let j = i + 1;
          let buf = "";
          while (j < s.length && s[j] !== '"') {
            if (s[j] === "\\") {
              buf += s[j] + s[j + 1];
              j += 2;
              continue;
            }
            buf += s[j++];
          }
          const v = JSON.parse(`"${buf}"`);
          if (/[A-Za-z]{2}/.test(v)) keys.add(v);
          i = j;
          continue;
        }
        if (c === "(") depth++;
        else if (c === ")") depth--;
      }
    }
    for (const t of s.matchAll(/<T>\s*([^<{]+?)\s*<\/T>/g)) keys.add(t[1].replace(/\s+/g, " "));
  }
  return keys;
}

// Literals that sit inside t(…) but are not user-facing text.
const NOT_TEXT = new Set([" District", "scan.", "Scan ", "content", "footer", "header"]);

describe("Turkish UI dictionary", () => {
  it("translates every literal UI string in the source", () => {
    const missing = [...sourceKeys()].filter((k) => !NOT_TEXT.has(k) && !(k in uiTr));
    expect(missing).toEqual([]);
  });

  it("keeps every {placeholder} of the English text", () => {
    const broken = Object.entries(uiTr).filter(([en, tr]) => {
      const vars = (x) => [...x.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      return JSON.stringify(vars(en)) !== JSON.stringify(vars(tr));
    });
    expect(broken).toEqual([]);
  });

  it("falls back to English and fills placeholders", () => {
    expect(translate("tr", "{n} pages", { n: 3 })).toBe("3 sayfa");
    expect(translate("en", "{n} pages", { n: 3 })).toBe("3 pages");
    expect(translate("tr", "Something new")).toBe("Something new");
  });
});

describe("Turkish findings", () => {
  it("covers every SiteWorld rule and every axe-core rule SiteWorld runs", () => {
    expect(Object.keys(RULES).filter((id) => !RULES_TR[id])).toEqual([]);
    const axe = require("axe-core");
    const ids = axe
      .getRules(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
      .map((r) => r.ruleId);
    expect(ids.filter((id) => !AXE_TR[id])).toEqual([]);
  });

  it("keeps counts and names from dynamic titles", () => {
    expect(
      localizeFinding({ ruleId: "broken-internal-link", title: "3 broken internal links" }, "tr").title,
    ).toBe("3 bozuk iç link");
    expect(
      localizeFinding({ ruleId: "vulnerable-library", title: "jQuery 1.11.1: known vulnerabilities" }, "tr")
        .title,
    ).toBe("jQuery 1.11.1: bilinen güvenlik açıkları");
    const axe = localizeFinding(
      {
        ruleId: "axe:color-contrast",
        title: "Needs manual review: Elements must meet minimum color contrast ratio thresholds",
        recommendation: "Fix it — rule guide: https://dequeuniversity.com/rules/axe/4.10/color-contrast",
      },
      "tr",
    );
    expect(axe.title).toBe("Elle incelenmeli: Öğeler asgari renk kontrastı oranlarını karşılamalı");
    expect(axe.recommendation).toContain("https://dequeuniversity.com/rules/axe/4.10/color-contrast");
    // English is returned unchanged.
    const f = { ruleId: "title-missing", title: "Missing page title", description: "d", recommendation: "r" };
    expect(localizeFinding(f, "en")).toEqual({ title: f.title, description: "d", recommendation: "r" });
  });
});
