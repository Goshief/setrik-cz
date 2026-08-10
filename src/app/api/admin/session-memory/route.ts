import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { loadHomepageViewerSignals } from "@/lib/homepageSignals";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/session-memory", request);
  if (!guard.ok) return guard.response;

  try {
    const signals = await loadHomepageViewerSignals();
    return NextResponse.json({
      ok: true,
      sessionMemory: signals.sessionMemorySnapshot,
      rankingInputs: {
        viewerKey: signals.viewerKey,
        persona: signals.persona,
        cartQueries: signals.cartQueries,
        watchlistProductKeys: signals.watchlistProductKeys,
        preferredStoreId: signals.preferredStoreId,
        preferredStoreSource: signals.preferredStoreSource,
        clickHistory: signals.clickHistory,
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "session_memory_debug_failed" },
      { status: 500 },
    );
  }
}
