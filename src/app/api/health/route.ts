import { NextResponse } from "next/server";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabaseClient";

/**
 * GET /api/health
 * Lehká kontrola: je nastavený klient a jde přečíst `offers_visible` (1 řádek)?
 * Vhodné pro monitoring / Docker healthcheck (nevyžaduje tajný klíč).
 */
export async function GET() {

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false
      },
      { status: 503 },
    );
  }

  try {
    const { error } = await getSupabase()
      .from("offers_visible")
      .select("id")
      .limit(1);

    if (error) {
      return NextResponse.json(
        {
          ok: false
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true
    });
  } catch {
    return NextResponse.json(
      {
        ok: false
      },
      { status: 503 },
    );
  }
}
