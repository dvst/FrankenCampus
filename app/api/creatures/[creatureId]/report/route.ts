import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { CREATURES_TAG } from "@/lib/cache-tags";
import { reportCreature } from "@/lib/reports";
import { withServerTiming } from "@/lib/timing";


// POST /api/creatures/:creatureId/report. One report per user; repeating it
// succeeds with `alreadyReported: true`.
// Returns its Supabase timings in a Server-Timing header. Errors carry a
// dictionary key (messageKey) that the browser translates (Phase 8, req 5).
export const POST = withServerTiming(handlePost);

async function handlePost(
  _request: Request,
  { params }: { params: Promise<{ creatureId: string }> },
) {
  const { creatureId } = await params;
  try {
    const result = await reportCreature(creatureId);
    if (result.ok) {
      // A new report can hide the creature (3 reports), so the cached feed
      // and detail must not keep showing it. One report per user per
      // creature keeps this cheap. `expire: 0`: next read is fresh.
      if (!result.alreadyReported) revalidateTag(CREATURES_TAG, { expire: 0 });
      return NextResponse.json({ reported: true, alreadyReported: result.alreadyReported });
    }
    if (result.reason === "no-session") {
      return NextResponse.json(
        { error: "no-session", messageKey: "errors.report.no_session" },
        { status: 401 },
      );
    }
    if (result.reason === "not-found") {
      return NextResponse.json(
        { error: "not-found", messageKey: "errors.report.not_found" },
        { status: 404 },
      );
    }
  } catch (e) {
    console.error("[report] failed", e);
  }
  return NextResponse.json(
    { error: "server-error", messageKey: "errors.report.failed" },
    { status: 500 },
  );
}
