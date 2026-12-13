/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { palette, paletteCssVars } from "./theme.js";

const tokensCss = readFileSync(fileURLToPath(new URL("../styles/tokens.css", import.meta.url)), "utf8");

function cssVar(name) {
  const match = tokensCss.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`));
  return match?.[1]?.toLowerCase();
}

describe("theme palette", () => {
  it.each(Object.entries(paletteCssVars))("%s matches its CSS token", (key, varName) => {
    expect(cssVar(varName), `${varName} missing from tokens.css`).toBeDefined();
    expect(palette[key]).toBe(cssVar(varName));
  });
});
