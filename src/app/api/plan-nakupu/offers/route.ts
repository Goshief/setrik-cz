import { NextResponse } from "next/server";
import { fetchOffersForUserFeed } from "@/lib/fetchOffersUserFeed";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ offers: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const bundle = await fetchOffersForUserFeed(
      undefined,
      undefined,
      undefined,
      "date_desc",
      "",
      2000,
    );
    return NextResponse.json(
      { offers: bundle.offers },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("[shopping-plan-api] offers load failed", error);
    return NextResponse.json(
      { error: "offers_unavailable", offers: [] },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
