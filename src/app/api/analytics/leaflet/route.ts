import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";

const EVENTS = new Set(["leaflet_open", "page_change", "fullscreen", "share", "hotspot_open", "offer_detail", "compare_prices", "add_to_list"]);

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const event = String(body.event ?? "");
    const leafletId = String(body.leafletId ?? "");
    if (!EVENTS.has(event) || !isLeafletDocumentId(leafletId)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const page = Number(body.page);
    const offerId = String(body.offerId ?? "").slice(0, 80) || null;
    console.info("[leaflet-analytics]", JSON.stringify({
      event,
      leafletId,
      page: Number.isFinite(page) && page > 0 ? Math.trunc(page) : null,
      offerId,
      at: new Date().toISOString(),
    }));
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
