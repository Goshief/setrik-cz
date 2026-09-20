import { NextResponse } from "next/server";
import { getDatedRecoveryOffers, OFFERS_SNAPSHOT_AS_OF } from "@/lib/offersDatedRecovery";
import { fetchOffersForUserFeedWithAbortSignal } from "@/lib/fetchOffersUserFeed";
import { withTimeout } from "@/lib/loadHomeOffersFeed";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { OFFERS_VISIBLE_COLUMN_LIST } from "@/lib/fetchOffersVisible";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";
import { filterOffersForPublicSearch } from "@/lib/offerInternalTestFilter";
import type { OfferRow } from "@/lib/offerDisplay";

export const dynamic = "force-dynamic";

const QUERY_LIMIT = 2000;
const LOAD_TIMEOUT_MS = 8_000;
const DIRECT_FALLBACK_TIMEOUT_MS = 12_000;

async function fetchDirectVisibleOffers(): Promise<OfferRow[]> {
  const baseUrl = getSupabaseUrlFromEnv();
  const apiKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!baseUrl || !apiKey) return [];

  const params = new URLSearchParams({
    select: OFFERS_VISIBLE_COLUMN_LIST.join(","),
    is_active_today: "eq.true",
    order: "valid_from.desc,id.desc",
    limit: String(Math.min(QUERY_LIMIT, 1000)),
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DIRECT_FALLBACK_TIMEOUT_MS);
  try {
    const response = await fetch(
      `${baseUrl}/rest/v1/offers_visible?${params.toString()}`,
      {
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: controller.signal,
      },
    );
    if (!response.ok) return [];
    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) return [];
    return filterOffersForPublicSearch(
      payload as Record<string, unknown>[],
    ) as OfferRow[];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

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

  // Shopping-list imagery must not depend on the multi-stage home feed.
  // Read the public active catalog first; only use the heavier feed on failure.
  const directOffers = await fetchDirectVisibleOffers();
  if (directOffers.length > 0) {
    return NextResponse.json(
      { offers: directOffers },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" } },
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
    if (bundle.offers.length > 0) {
      return NextResponse.json(
        { offers: bundle.offers },
        { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" } },
      );
    }
  } catch (error) {
    console.warn("[shopping-list-offers] direct catalog and feed unavailable", error instanceof Error ? error.message : "unknown");
  }
  // Emergency, explicitly dated public catalog: real offers and approved image metadata.
  // Every request rechecks validity; never invent prices or claim this is live.
  const recoveryOffers = getDatedRecoveryOffers();
  if (recoveryOffers.length > 0) {
    return NextResponse.json(
      { offers: recoveryOffers, snapshotAsOf: OFFERS_SNAPSHOT_AS_OF },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=60" } },
    );
  }
  // Do not cache an outage as a valid empty catalog. The client keeps the
  // last nonempty list and retries so pictures do not disappear mid-session.
  return NextResponse.json(
    { offers: [], unavailable: true },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
