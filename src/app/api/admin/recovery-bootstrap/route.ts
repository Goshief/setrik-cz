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

export const dynamic = "force-dynamic";

/**
 * Empty-only recovery seed for Setrik Clean. Public catalog data is not a
 * secret; once offers exist the handler becomes a no-op.
 */
export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    const offers = await countRecoveredOffers(admin);
    return NextResponse.json({
      ok: true,
      populated: offers > 0,
      offers,
      catalog: {
        offers: RECOVERY_OFFERS.length,
        branches: RECOVERY_BRANCHES.length,
        leaflets: RECOVERY_LEAFLETS.length,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "unknown_error",
      },
      { status: 503 },
    );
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
        status: "error",
        error: error instanceof Error ? error.message : "unknown_error",
      },
      { status: 500 },
    );
  }
}
