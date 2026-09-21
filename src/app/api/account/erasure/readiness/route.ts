import { NextResponse } from "next/server";
import { ACCOUNT_ERASURE_EXCLUSIONS, ACCOUNT_ERASURE_STEPS, isFullErasureReady } from "@/lib/accountErasurePlan";
import { getServerUserSafe } from "@/lib/supabase/authServer";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function json(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}

/**
 * Read-only authenticated readiness endpoint. No DELETE/POST handler is
 * registered. In particular, this MUST NOT delete only the Auth account.
 */
export async function GET() {
  let supabase;
  try {
    supabase = await createServerSupabaseClient();
  } catch {
    return json({ error: "Sluzba je docasne nedostupna." }, 503);
  }

  const { user, errorMessage } = await getServerUserSafe(supabase, 5_000);
  if (errorMessage) {
    return json({ error: "Overeni prihlaseni se nezdarilo." }, 503);
  }
  if (!user) return json({ error: "Nejprve se prihlas." }, 401);

  return json({
    ready: isFullErasureReady(),
    status: "blocked_pending_retention_and_guest_ownership_review",
    mappedDirectAccountTables: [...new Set(ACCOUNT_ERASURE_STEPS.map((step) => step.table))].length,
    blockers: ACCOUNT_ERASURE_EXCLUSIONS,
    message: "Vymaz uctu se zatim nespousti. Neoverene vazby na anonymni relace a retence brani slibu uplneho vymazu.",
  }, 200);
}
