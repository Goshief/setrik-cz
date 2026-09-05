import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { leafletDetailPath } from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const retailer = String(params.get("retailer") ?? "").trim().toLowerCase();
  const regionKey = String(params.get("region") ?? "").trim();
  if (!retailer || !/^[a-z0-9_-]{2,40}$/.test(retailer)) {
    return NextResponse.json({ leaflet: null, reason: "invalid_retailer" }, { status: 400 });
  }

  try {
    const admin = getSupabaseAdmin();
    const today = todayYmdInPrague();
    let query = admin
      .from("leaflet_documents")
      .select("id,region_key,created_at")
      .eq("retailer_id", retailer)
      .lte("valid_from", today)
      .gte("valid_to", today)
      .not("storage_path", "is", null)
      .order("created_at", { ascending: false })
      .limit(20);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const rows = Array.isArray(data) ? data : [];
    const exact = regionKey ? rows.find((row) => String(row.region_key ?? "") === regionKey) : null;
    const national = rows.find((row) => !String(row.region_key ?? "").trim());
    const chosen = exact ?? national ?? rows[0] ?? null;
    if (!chosen?.id) return NextResponse.json({ leaflet: null, reason: "not_found" }, { status: 404 });
    return NextResponse.json({
      leaflet: {
        id: String(chosen.id),
        href: leafletDetailPath(String(chosen.id)),
        regional: Boolean(exact),
      },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[letaky:region] failed", error);
    return NextResponse.json({ leaflet: null, reason: "unavailable" }, { status: 503 });
  }
}
