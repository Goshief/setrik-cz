import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { countRecoveredOffers } from "@/lib/seedRecoveredCatalog";
import { formatSupabaseError } from "@/lib/formatSupabaseError";

export const dynamic = "force-dynamic";

function describeBootstrapError(error: unknown): string {
  const formatted = formatSupabaseError(error).trim();
  if (
    formatted &&
    formatted !== "{}" &&
    formatted !== "[object Object]" &&
    formatted !== "Error" &&
    formatted !== "Error:"
  ) {
    return formatted;
  }
  if (error instanceof Error) {
    const name = error.name || "Error";
    return error.message.trim()
      ? `${name}: ${error.message}`
      : `${name}: empty_message`;
  }
  return "supabase_admin_query_failed";
}

/** Read-only legacy recovery status. This endpoint never seeds production. */
export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    const offers = await countRecoveredOffers(admin);
    return NextResponse.json(
      {
        ok: true,
        populated: offers > 0,
        offers,
        source: offers > 0 ? "database" : "empty",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        populated: false,
        offers: 0,
        source: "unavailable",
        error: describeBootstrapError(error),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

/** Recovery demo seeding is intentionally disabled in every environment. */
export async function POST() {
  return NextResponse.json(
    {
      status: "disabled",
      message: "Bundled recovery catalog seeding is disabled.",
    },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
