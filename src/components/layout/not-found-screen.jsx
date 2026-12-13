/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { StatusScreen } from "@/components/ui/status-screen";
import { routes } from "@/config/routes";

/** The 404 message, used by not-found.jsx and global-not-found.jsx. */
export function NotFoundScreen() {
  return (
    <StatusScreen
      visual={<span className="tabular font-display text-5xl font-semibold text-electric-400">404</span>}
      title="Nothing is built at this address"
      description={
        <p>The page you asked for doesn&apos;t exist. Check the URL, or start again from the home page.</p>
      }
      actions={
        <>
          <Button asChild>
            <Link href={routes.home}>Go to home page</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href={routes.explore}>Explore demo worlds</Link>
          </Button>
        </>
      }
    />
  );
}
