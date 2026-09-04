import { NextResponse } from "next/server";
import { fetchOffersForUserFeedWithAbortSignal } from "@/lib/fetchOffersUserFeed";
import { withTimeout } from "@/lib/loadHomeOffersFeed";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

export const dynamic = "force-dynamic";

const QUERY_LIMIT = 2000;
const LOAD_TIMEOUT_MS = 8_000;

/**
 * Catalog for `/muj-nakupni-seznam` matching. The HTML route must not serialize
 * this payload into the document — that 4MB RSC dump exceeds Cloudflare CPU
 * (error 1102). This endpoint is cached separately and fail-open.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { offers: [] },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=10" } },
    );
  }

  try {
    const bundle = await withTimeout(
      (signal) =>
        fetchOffersForUserFeedWithAbortSignal(
          signal,
          undefined,
          undefined,
          undefined,
          "date_desc",
          "",
          QUERY_LIMIT,
        ),
      LOAD_TIMEOUT_MS,
      "shopping-list-offers",
    );
    const offers = bundle.offers;
    const cacheControl =
      offers.length === 0
        ? "public, max-age=0, s-maxage=10"
        : "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
    return NextResponse.json(
      { offers },
      { headers: { "Cache-Control": cacheControl } },
    );
  } catch {
    return NextResponse.json(
      { offers: [] },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=10" } },
    );
  }
}
