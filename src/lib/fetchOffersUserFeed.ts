import {
  fetchOffersForHome,
  type HomeBrandTypeFilter,
  type HomeOffersSort,
} from "@/lib/fetchOffersVisible";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { runUserFacingOfferPipeline } from "@/domain/offers/userFacingPipeline";
import { getOfferPipelineMode } from "@/domain/offers/env";
import type { OfferRow } from "@/lib/offerDisplay";
import type { UserFacingMetrics } from "@/domain/offers/userFacingPipeline";
import { preferLoyaltyRowWhenFlyerPairExists } from "@/lib/mergeFlyerLoyaltyOffers";
import type { SupabaseClient } from "@supabase/supabase-js";

export function todayUtcYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

type FetchArgs = [
  search?: string,
  storeId?: string,
  category?: string,
  sort?: HomeOffersSort,
  brandType?: HomeBrandTypeFilter,
  rowLimit?: number,
  supabase?: SupabaseClient,
];

export type UserFeedBundle = {
  offers: OfferRow[];
  metrics: UserFacingMetrics;
  dataAsOfYmd: string;
};

const PUBLIC_FEED_ROW_LIMIT = 200;
const ADMIN_FEED_ROW_LIMIT = 500;

/**
 * Emergency DB protection mode.
 *
 * Public requests must perform one bounded offers read only. Expensive
 * editorial/admin/image override fan-out is temporarily skipped while the
 * primary database recovers from resource exhaustion.
 */
export async function fetchOffersForUserFeed(
  ...args: FetchArgs
): Promise<UserFeedBundle> {
  return fetchOffersForUserFeedWithAbortSignal(undefined, ...args);
}

/** Serverový render předává signál timeoutu až do PostgREST dotazu. */
export async function fetchOffersForUserFeedWithAbortSignal(
  signal: AbortSignal | undefined,
  ...args: FetchArgs
): Promise<UserFeedBundle> {
  return fetchOffersForUserFeedInternal(signal, args);
}

async function fetchOffersForUserFeedInternal(
  signal: AbortSignal | undefined,
  args: FetchArgs,
): Promise<UserFeedBundle> {
  const [
    search,
    storeId,
    category,
    sort,
    brandType,
    rowLimit,
    supabase,
  ] = args;

  const safeRowLimit = Math.min(
    Math.max(1, rowLimit ?? PUBLIC_FEED_ROW_LIMIT),
    PUBLIC_FEED_ROW_LIMIT,
  );

  const raw = await fetchOffersForHome(
    search,
    storeId,
    category,
    sort,
    brandType,
    safeRowLimit,
    supabase,
    signal,
  );

  const bundle = runUserFacingOfferPipeline(
    raw,
    todayUtcYmd(),
    getOfferPipelineMode(),
  );
  const deduplicated = preferLoyaltyRowWhenFlyerPairExists(bundle.offers);
  const offers = deduplicated;

  return {
    offers: enrichOffersWithCardImageUrls(offers),
    metrics: {
      ...bundle.metrics,
      outputCount: offers.length,
    },
    dataAsOfYmd: bundle.dataAsOfYmd,
  };
}

/** Administrační načtení širší sady, stále omezené během DB incidentu. */
export async function fetchAllOffersForUserFeed(
  search?: string,
  storeId?: string,
  category?: string,
  sort?: HomeOffersSort,
  brandType?: HomeBrandTypeFilter,
  _options: Record<string, unknown> = {},
  _runtimeContext: Record<string, unknown> = {},
): Promise<UserFeedBundle> {
  void _options;
  void _runtimeContext;
  return fetchOffersForUserFeedInternal(
    undefined,
    [search, storeId, category, sort, brandType, ADMIN_FEED_ROW_LIMIT],
  );
}
