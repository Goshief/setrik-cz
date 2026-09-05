import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { buildLeafletHotspots } from "@/lib/leafletHotspots";
import type { OfferRow } from "@/lib/offerDisplay";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) {
    return NextResponse.json({ hotspots: [], offers: [] }, { status: 404 });
  }

  try {
    const publicClient = createPublicSupabaseClient();
    const { data: offerData, error: offerError } = await publicClient.rpc(
      "get_active_offers_for_leaflet",
      { p_leaflet_id: id },
    );
    if (offerError) {
      return NextResponse.json(
        { hotspots: [], offers: [], unavailable: true },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    const offers = (Array.isArray(offerData) ? offerData : []) as OfferRow[];

    let candidates: unknown[] = [];
    try {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin
        .from("leaflet_item_candidates")
        .select("*")
        .eq("leaflet_id", id)
        .not("approved_offer_id", "is", null)
        .limit(500);
      if (!error && Array.isArray(data)) candidates = data;
    } catch (error) {
      console.warn("[letaky:hotspots] candidate geometry unavailable", error);
    }

    const hotspots = buildLeafletHotspots(candidates, offers).map((hotspot) => ({
      offerId: hotspot.offerId,
      page: hotspot.page,
      x: hotspot.x,
      y: hotspot.y,
      width: hotspot.width,
      height: hotspot.height,
      offerHref: hotspot.offerHref,
      compareHref: hotspot.compareHref,
      offer: hotspot.offer,
    }));

    return NextResponse.json(
      { hotspots, offers, unavailable: false },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=900" } },
    );
  } catch (error) {
    console.error("[letaky:hotspots] failed", error);
    return NextResponse.json(
      { hotspots: [], offers: [], unavailable: true },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
