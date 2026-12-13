/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { Spinner } from "@/components/ui/spinner";

export default function Loading() {
  return (
    <div className="bg-blueprint flex flex-1 items-center justify-center py-24">
      <Spinner label="Loading page" />
    </div>
  );
}
