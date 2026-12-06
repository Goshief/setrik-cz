import type { OfferRow } from "@/lib/offerDisplay";
import { supabaseUrlHostSafe } from "@/lib/homeFeedDiagnostics";
import { fetchAllOffersForHome } from "@/lib/fetchOffersVisible";
import { isOfferRowActiveForFeed } from "@/lib/offerActiveEligibility";

const HOME_DEFAULT_LIMIT = 100;
const homeReads = new Map<number, { expires: number; rows: Promise<OfferRow[]> }>();

function toErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "Unknown error");
  }
  return String(error ?? "Unknown error");
}

function normalizeHomeRows(rows: OfferRow[]): OfferRow[] {
  return rows.filter((row) => isOfferRowActiveForFeed(row));
}

/** Uncached homepage fallback fetch — always hits Supabase live. */
async function readOffersForHomeRaw(
  limit = HOME_DEFAULT_LIMIT,
): Promise<OfferRow[]> {
  const safeLimit = Math.min(Math.max(1, limit), HOME_DEFAULT_LIMIT);

  try {
    console.info("[fetchOffersForHome] start", {
      supabaseUrlHost: supabaseUrlHostSafe(),
      limit: safeLimit,
    });
    const rows = await fetchAllOffersForHome(
      undefined,
      undefined,
      undefined,
      "date_desc",
      "",
      {
        activeOnly: true,
        enforcePublicImages: false,
        rowLimit: safeLimit,
      },
    );
    const normalized = normalizeHomeRows(rows).slice(0, safeLimit);
    console.info("[fetchOffersForHome] complete", {
      supabaseUrlHost: supabaseUrlHostSafe(),
      final_count: normalized.length,
    });
    return normalized;
  } catch (error) {
    throw new Error(`fetchOffersForHomeRaw failed: ${toErrorMessage(error)}`);
  }
}

/** Coalesce public feed reads within a warm runtime; do not cache failures. */
export async function fetchOffersForHomeRaw(limit = HOME_DEFAULT_LIMIT): Promise<OfferRow[]> {
  const key = Math.min(Math.max(1, Math.trunc(limit) || 1), HOME_DEFAULT_LIMIT);
  const hit = homeReads.get(key);
  if (hit && hit.expires > Date.now()) return (await hit.rows).map(row => ({ ...row }));
  const rows = readOffersForHomeRaw(key).catch(error => {
    if (homeReads.get(key)?.rows === rows) homeReads.delete(key);
    throw error;
  });
  homeReads.set(key, { expires: Date.now() + 60_000, rows });
  return (await rows).map(row => ({ ...row }));
}

/** @deprecated Use fetchOffersForHomeRaw. */
export async function fetchOffersForHome(): Promise<OfferRow[]> {
  return fetchOffersForHomeRaw(HOME_DEFAULT_LIMIT);
}
