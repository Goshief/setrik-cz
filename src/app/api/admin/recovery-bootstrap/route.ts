import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  countRecoveredOffers,
  seedRecoveredCatalog,
} from "@/lib/seedRecoveredCatalog";
import {
  RECOVERY_BRANCHES,
  RECOVERY_LEAFLETS,
  RECOVERY_OFFERS,
} from "@/lib/recoveryCatalog";
import { formatSupabaseError } from "@/lib/formatSupabaseError";

export const dynamic = "force-dynamic";

const CATALOG = {
  offers: RECOVERY_OFFERS.length,
  branches: RECOVERY_BRANCHES.length,
  leaflets: RECOVERY_LEAFLETS.length,
};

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

/**
 * Empty-only recovery seed for Setrik Clean. Public catalog data is not a
 * secret; once offers exist the handler becomes a no-op. When the Worker
 * cannot write through a stale service-role key, the bundled catalog still
 * keeps the public site usable.
 */
export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    const offers = await countRecoveredOffers(admin);
    return NextResponse.json({
      ok: true,
      populated: offers > 0,
      offers,
      source: offers > 0 ? "database" : "bundled",
      catalog: CATALOG,
    });
  } catch (error) {
    return NextResponse.json({
      ok: true,
      populated: false,
      offers: 0,
      source: "bundled",
      error: describeBootstrapError(error),
      catalog: CATALOG,
    });
  }
}

export async function POST() {
  try {
    const admin = getSupabaseAdmin();
    const result = await seedRecoveredCatalog(admin);
    return NextResponse.json(result, {
      status: result.status === "seeded" ? 201 : 200,
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "bundled_fallback",
        error: describeBootstrapError(error),
        offers: RECOVERY_OFFERS.length,
        branches: RECOVERY_BRANCHES.length,
        leaflets: RECOVERY_LEAFLETS.length,
      },
      { status: 200 },
    );
  }
}
