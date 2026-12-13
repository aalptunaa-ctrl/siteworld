/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { setTheme, useTheme } from "@/lib/theme/theme";

/** Light / dark switch. The icon shows the theme you'll switch to. */
export function ThemeToggle({ labels }) {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? labels.toLight : labels.toDark;
  return (
    <Button variant="ghost" size="icon" onClick={() => setTheme(next)} aria-label={label} title={label}>
      {next === "light" ? <Sun /> : <Moon />}
    </Button>
  );
}
