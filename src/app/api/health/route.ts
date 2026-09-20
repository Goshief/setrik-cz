import { NextResponse } from "next/server";
import { formatSupabaseError } from "@/lib/formatSupabaseError";
import { isProductionTrafficStopped } from "@/lib/productionTrafficStop";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabaseClient";

/**
 * GET /api/health
 * Lehká kontrola: je nastavený klient a jde přečíst `offers_visible` (1 řádek)?
 * Vhodné pro monitoring / Docker healthcheck (nevyžaduje tajný klíč).
 * Bez `count=exact`, které na view spouští plný scan.
 */
export async function GET() {
  const started = Date.now();

  if (isProductionTrafficStopped()) {
    return NextResponse.json({
      ok: true,
      service: "setrik",
      supabase: "stopped",
      ms: Date.now() - started,
    });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        service: "setrik",
        supabase: "not_configured",
        message:
          "Chybí NEXT_PUBLIC_SUPABASE_URL nebo anon klíč v .env.local — aplikace naběhne, ale databáze není připojená.",
        ms: Date.now() - started,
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
          ok: false,
          service: "setrik",
          supabase: "error",
          message: formatSupabaseError(error),
          ms: Date.now() - started,
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      service: "setrik",
      supabase: "ok",
      ms: Date.now() - started,
    });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        service: "setrik",
        supabase: "error",
        message: formatSupabaseError(e),
        ms: Date.now() - started,
      },
      { status: 503 },
    );
  }
}
