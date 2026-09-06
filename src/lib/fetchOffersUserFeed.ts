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
import { applyOfferEditorial, type EditorialRuntimeContext } from "@/lib/offerEditorial";
import { applyOfferAdminOverrides } from "@/lib/offerAdminOverrides";
import { applyOfferImageOverrides } from "@/lib/offerImageOverrides";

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
  activeOnly?: boolean,
];

export type UserFeedBundle = {
  offers: OfferRow[];
  metrics: UserFacingMetrics;
  dataAsOfYmd: string;
};

/**
 * Nabídky pro uživatelský feed / tabulku: stejné dotazy jako `fetchOffersForHome`,
 * po načtení projde centrálním pipeline (platnost, publikace, deduplikace) a
 * u páru leták + karta ponechá jen řádek s věrnostní cenou (sjednocení s přehledem).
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
  return fetchOffersForUserFeedInternal(signal, args, {});
}

async function fetchOffersForUserFeedInternal(
  signal: AbortSignal | undefined,
  args: FetchArgs,
  runtimeContext: EditorialRuntimeContext,
): Promise<UserFeedBundle> {
  const [
    search,
    storeId,
    category,
    sort,
    brandType,
    rowLimit,
    supabase,
    activeOnly = false,
  ] = args;
  const raw = await fetchOffersForHome(
    search,
    storeId,
    category,
    sort,
    brandType,
    rowLimit,
    supabase,
    signal,
    activeOnly,
  );
  const bundle = runUserFacingOfferPipeline(
    raw,
    todayUtcYmd(),
    getOfferPipelineMode(),
  );
  const deduplicated = preferLoyaltyRowWhenFlyerPairExists(bundle.offers);

  // During production DB recovery the public feed must be a single bounded offers read.
  // The editorial layer fans out into several additional Supabase tables and can
  // multiply I/O further when transient failures trigger retries. Keep the base
  // feed available and restore editorial reads only after DB health is verified.
  if (
    process.env.NODE_ENV === "production" &&
    process.env.SUPABASE_SHED_RECOVERY_READS !== "0"
  ) {
    return {
      offers: enrichOffersWithCardImageUrls(deduplicated),
      metrics: {
        ...bundle.metrics,
        outputCount: deduplicated.length,
      },
      dataAsOfYmd: bundle.dataAsOfYmd,
    };
  }

  // Publikační vrstvu aplikujeme až po validaci a deduplikaci. Editovaný název
  // tak nemůže změnit identitu řádku během pipeline, ale na veřejné kartě se projeví.
  let offers = deduplicated;
  try {
    const editorial = await applyOfferEditorial(deduplicated, runtimeContext);
    // Historická produktová editorial data mohou sdílet širší entity_key mezi
    // různými nabídkami. Název proto veřejně mění až jednoznačný offer override;
    // ostatní produktová pole (ceny, platnost, SEO, pořadí) zůstávají aktivní.
    const titleSafeEditorial = editorial.map((offer, index) => ({
      ...offer,
      extracted_name: deduplicated[index]?.extracted_name ?? offer.extracted_name,
      editorial_title: deduplicated[index]?.editorial_title ?? null,
    }));
    const offerOverridden = await applyOfferAdminOverrides(titleSafeEditorial);
    const imageOverridden = await applyOfferImageOverrides(offerOverridden);
    offers = imageOverridden.filter((offer) => offer.editorial_hide_card !== true);
  } catch (error) {
    // Veřejný feed nesmí spadnout při dočasné nedostupnosti editační vrstvy.
    console.warn(
      "[fetchOffersForUserFeed] publikační vrstva nedostupná, použit zdrojový feed:",
      error instanceof Error ? error.message : "unknown error",
    );
  }
  return {
    offers: enrichOffersWithCardImageUrls(offers),
    metrics: {
      ...bundle.metrics,
      outputCount: offers.length,
    },
    dataAsOfYmd: bundle.dataAsOfYmd,
  };
}

/**
 * Homepage/admin feed. Veřejná homepage nepotřebuje skenovat tisíce historických
 * nabídek: aktivní filtr se proto posílá přímo do PostgREST/PostgreSQL a limit
 * je během recovery omezený na 250. Tím se dál snižuje diskové I/O i objem
 * následných editorial dotazů.
 */
export async function fetchAllOffersForUserFeed(
  search?: string,
  storeId?: string,
  category?: string,
  sort?: HomeOffersSort,
  brandType?: HomeBrandTypeFilter,
  _options: Record<string, unknown> = {},
  _runtimeContext: EditorialRuntimeContext = {},
): Promise<UserFeedBundle> {
  const requestedLimit = Number(_options.rowLimit);
  const rowLimit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(1, Math.trunc(requestedLimit)), 250)
    : 250;
  const activeOnly = _options.activeOnly !== false;

  return fetchOffersForUserFeedInternal(
    undefined,
    [search, storeId, category, sort, brandType, rowLimit, undefined, activeOnly],
    _runtimeContext,
  );
}
