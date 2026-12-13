/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. MIT License. */

import { LegalDocument } from "@/features/legal/legal-document";

export const metadata = {
  title: "SiteWorldBot",
  description: "What SiteWorld's crawler does and how to block it with robots.txt.",
  alternates: { canonical: "/bot" },
};

export default function Page() {
  return <LegalDocument kind="bot" />;
}
