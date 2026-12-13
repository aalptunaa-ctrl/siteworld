/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { FlaskConical, Radar } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/ui";

const labels = {
  demo: {
    text: "Demo data",
    title: "Sample data for exploring SiteWorld. It does not describe a real website.",
  },
  scan: {
    text: "Scanned",
    title: "Collected by scanning the live website.",
  },
};

/** Shown wherever world data is displayed, so demo data is never mistaken for a real scan. */
export function DataSourceBadge({ source, className }) {
  const t = useT();
  const { text, title } = labels[source];
  return (
    <Badge tone={source === "demo" ? "accent" : "data"} title={t(title)} className={className}>
      {source === "demo" ? <FlaskConical aria-hidden="true" /> : <Radar aria-hidden="true" />}
      {t(text)}
    </Badge>
  );
}
