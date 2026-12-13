/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { LegalDocument } from "@/features/legal/legal-document";

export const metadata = {
  title: "Terms of use",
  description: "Rules for the public SiteWorld demo.",
  alternates: { canonical: "/terms" },
};

export default function Page() {
  return <LegalDocument kind="terms" />;
}
