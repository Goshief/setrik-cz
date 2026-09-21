import { NextResponse } from "next/server";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabaseClient";

/** Minimal public availability probe: never disclose configuration or DB errors. */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const { error } = await getSupabase().from("offers_visible").select("id").limit(1);
    return NextResponse.json({ ok: !error }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
