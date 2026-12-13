/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { LegalDocument } from "@/features/legal/legal-document";

export const metadata = {
  title: "Privacy",
  description: "What the SiteWorld demo stores, for how long, and why.",
  alternates: { canonical: "/privacy" },
};

export default function Page() {
  return <LegalDocument kind="privacy" />;
}
