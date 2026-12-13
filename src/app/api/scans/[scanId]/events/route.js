/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { getDb } from "@/server/db/index.js";
import { eventsAfter, getScan } from "@/server/db/scan-repository.js";
import { handle } from "@/server/http/respond.js";
import { requireScan } from "@/server/services/scan-service.js";

const TERMINAL = new Set(["completed", "failed", "cancelled"]);

/**
 * GET /api/scans/:scanId/events — Server-Sent Events. Each event carries its
 * sequence number as the SSE id, so a reconnecting EventSource resumes after
 * the last event it saw (Last-Event-ID). Events are read from the database,
 * so progress survives page reloads and server restarts.
 */
export const GET = handle(async (request, { params }) => {
  const { scanId } = await params;
  requireScan(scanId);
  const db = getDb();
  const url = new URL(request.url);
  let last = Number(request.headers.get("last-event-id") ?? url.searchParams.get("after") ?? 0) || 0;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (text) => controller.enqueue(encoder.encode(text));
      send("retry: 3000\n\n");
      let idle = 0;
      while (!request.signal.aborted) {
        const events = eventsAfter(db, scanId, last);
        for (const e of events) {
          send(`id: ${e.seq}\nevent: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
          last = e.seq;
        }
        const scan = getScan(db, scanId);
        if (events.length === 0 && TERMINAL.has(scan.status)) break;
        if (events.length === 0 && ++idle % 30 === 0) send(": keep-alive\n\n");
        if (events.length > 0) idle = 0;
        await new Promise((r) => setTimeout(r, events.length >= 500 ? 0 : 500));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
    },
  });
});
