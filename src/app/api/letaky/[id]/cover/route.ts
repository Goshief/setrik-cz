import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { resolveLeafletCoverUrl } from "@/lib/leafletDocumentAccess";
import { loadActiveLeafletById } from "@/lib/loadActiveLeaflets";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isLeafletDocumentId(id)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const loaded = await loadActiveLeafletById(id);
  if (loaded.kind === "unavailable") {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  if (loaded.kind === "not_found") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const coverUrl = await resolveLeafletCoverUrl(loaded.document);
  if (!coverUrl) {
    return NextResponse.json({ error: "missing_cover" }, { status: 404 });
  }

  return NextResponse.redirect(coverUrl, {
    status: 302,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}
