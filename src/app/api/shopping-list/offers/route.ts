import { NextResponse } from "next/server";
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
    let offers = bundle.offers;
    if (offers.length === 0) {
      offers = await fetchDirectVisibleOffers();
    }
    const cacheControl =
      offers.length === 0
        ? "public, max-age=0, s-maxage=10"
        : "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
    return NextResponse.json(
      { offers },
      { headers: { "Cache-Control": cacheControl } },
    );
  } catch {
    const offers = await fetchDirectVisibleOffers();
    return NextResponse.json(
      { offers },
      {
        headers: {
          "Cache-Control":
            offers.length === 0
              ? "public, max-age=0, s-maxage=10"
              : "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  }
}
