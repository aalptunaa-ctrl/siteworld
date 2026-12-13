/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { Suspense } from "react";

import { Container } from "@/components/ui/container";
import { Spinner } from "@/components/ui/spinner";
import { ScanProgress } from "@/features/scan/scan-progress";

export const metadata = { title: "Scan progress", robots: { index: false } };

export default function ScanProgressPage({ params }) {
  return (
    <div className="bg-blueprint flex-1">
      <Container className="py-12 sm:py-16">
        <Suspense fallback={<Spinner label="Loading scan" />}>
          <ScanRoute params={params} />
        </Suspense>
      </Container>
    </div>
  );
}

async function ScanRoute({ params }) {
  const { scanId } = await params;
  return <ScanProgress scanId={scanId} />;
}
