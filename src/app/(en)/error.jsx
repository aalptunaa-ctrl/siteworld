/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { StatusScreen } from "@/components/ui/status-screen";
import { routes } from "@/config/routes";
import { errorMessages, isAppError } from "@/lib/errors";

export default function ErrorPage({ error, retry }) {
  useEffect(() => {
    // Replaced by the monitoring hook in the production phase; never swallow silently.
    console.error(error);
  }, [error]);

  const description = isAppError(error) ? error.message : errorMessages.internal_error;

  return (
    <main id="main" className="flex flex-1 flex-col">
      <StatusScreen
        visual={<TriangleAlert aria-hidden="true" className="size-10 text-warning" />}
        title="This page couldn't load"
        description={<p>{description}</p>}
        actions={
          <>
            <Button onClick={retry}>
              <RotateCcw aria-hidden="true" />
              Try again
            </Button>
            <Button asChild variant="secondary">
              <Link href={routes.home}>Go to home page</Link>
            </Button>
          </>
        }
      />
    </main>
  );
}
