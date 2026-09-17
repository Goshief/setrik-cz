import { fetchAllOffersForHome } from "@/lib/fetchOffersVisible";
import { fetchAllOffersForUserFeed } from "@/lib/fetchOffersUserFeed";
import {
  getHomepageOfferView,
  loadHomepageOffersFeed,
  sortHomepageEntries,
  type HomepageOfferEntry,
  type HomepageOfferView,
  type HomepageOffersFeed,
} from "@/lib/homepageOffersFeed";
import { HOMEPAGE_MAX_PAGE_SIZE, type HomepageOffersQuery } from "@/lib/homepageOffersQuery";
import { loadHomepageViewerSignals, type HomepageViewerSignals } from "@/lib/homepageSignals";
import { rankHomepageOffers, type HomepageRankAudit } from "@/lib/homepageRelevance";
import { applyHomepageConditionalOrchestration } from "@/lib/homepageOrchestration";
import { mergeHomepageSponsoredSlots } from "@/lib/homepage/sponsored/sponsoredSlots";
import {
  attachHomepageExplanationToOffer,
  resolveHomepageExplanation,
  type HomepageExplanationDecision,
} from "@/lib/homepageExplanationLayer";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isProductionTrafficStopped } from "@/lib/productionTrafficStop";
import type { OfferRow } from "@/lib/offerDisplay";
import { applyOfferEditorial } from "@/lib/offerEditorial";
import { enrichOffersWithGenerationImageState } from "@/lib/enrichOffersWithGenerationImageState";
import { persistPromoBadgeMetadata } from "@/lib/promoBadgePersistence";
import { recordPromoBadgeEvents } from "@/lib/promoBadgeEvents";
import { applyCtrSelfRanking, buildCtrSelfRankingModel, type SelfRankingEvent } from "@/lib/ctrSelfRanking";
import { dedupeOffersByIdentity } from "@/lib/offerIdentityDedup";
import { PRODUCT_HEALTH_METRICS } from "@/lib/observabilityContract";
import {
  emitObservabilitySignal,
  observabilityErrorClass,
  OBSERVABILITY_DIMENSIONS,
} from "@/lib/runtimeObservability";
import { resolveFeedSnapshot, type TimeSnapshotBoundary } from "@/lib/timeSnapshotContract";
import { getOfferPipelineMode } from "@/domain/offers/env";
import { isOfferRowActiveForFeed } from "@/lib/offerActiveEligibility";
import {
  describeOfferRowGaps,
  logHomeFeedCounts,
  logHomeFeedLoadError,
  logHomeFeedRowDropped,
  resetHomeFeedRowDropLogs,
  supabaseUrlHostSafe,
} from "@/lib/homeFeedDiagnostics";
import { buildOfferSlug, hledaniOfferDetailHref } from "@/lib/offerSlug";
import { resolveContentValue } from "@/lib/content";
import {
  applyHomepageOfferOrder,
  CMS_HOMEPAGE_OFFER_ORDER_KEY,
  parseHomepageOfferOrder,
} from "@/lib/cmsHomepageOfferOrder";

type HomepagePageQuery = Omit<HomepageOffersQuery, "sort"> & {
  sort: HomepageOffersQuery["sort"] | "relevance_desc";
};

export type HomepageDebugEntry = {
  id: string;
  title: string;
  reasons: string[];
  explanation: HomepageExplanationDecision | null;
  score: number;
  audit: HomepageRankAudit;
};

export type HomepagePageData = HomepageOffersFeed & {
  snapshot: TimeSnapshotBoundary;
  viewerContext: HomepageViewerSignals;
  usedPersonalizedRanking: boolean;
  fallbackReason: string | null;
  debugEntries: HomepageDebugEntry[];
  runtimeDiagnostics: {
    source: "production_feed" | "test_feed" | "fallback_feed";
    candidateCount: number;
    appliedPromos: number;
    rankingFactors: string[];
  };
};

function defaultHomepageViewerSignals(): HomepageViewerSignals {
  return {
    persona: "guest",
    userId: null,
    viewerKey: null,
    anonymousSessionId: "server-fallback",
    sessionMemoryVersion: 1,
    sessionMemoryTtlSeconds: 0,
    sessionMemoryResetReason: null,
    sessionMemorySnapshot: {
      version: 1,
      viewerKey: null,
      sessionId: "server-fallback",
      expiresInSeconds: 0,
      persona: "guest",
      signals: {
        interactionCount: 0,
        clickedStores: [],
        clickedCategories: [],
        cartItemCount: 0,
        watchlistCount: 0,
        preferredStoreId: null,
        preferredStoreSource: "none",
      },
      privacy: {
        anonymousOnly: true,
        containsSensitiveData: false,
        storage: "cookie_id_plus_server_events",
      },
    },
    watchlistProductKeys: [],
    watchlistProfiles: [],
    cartQueries: [],
    cartItemCount: 0,
    cartSignalFresh: false,
    watchlistCount: 0,
    preferredStoreId: null,
    preferredStoreSource: "none",
    timezone: "Europe/Prague",
    todayLocalYmd: new Date().toISOString().slice(0, 10),
    clickHistory: {
      viewerKey: null,
      clickedOfferIds: [],
      clickedCategories: [],
      clickedBrands: [],
      clickedStores: [],
      clickedTerms: [],
      eventCount: 0,
    },
  };
}

function logHomepageServerError(
  code: string,
  error: unknown,
  context: Record<string, unknown> = {},
): void {
  const message = errorMessage(error);
  const stack = error instanceof Error ? error.stack : null;
  console.error(`[${code}]`, {
    message,
    stack,
    ...context,
  });
}

function release03Trace(stage: string, context: Record<string, unknown> = {}) {
  if (process.env.RELEASE03_TRACE !== "1") return;
  console.info("[RELEASE03_TRACE:homepage]", {
    stage,
    at: new Date().toISOString(),
    ...context,
  });
}

function emptyHomepageFeed(
  query: HomepagePageQuery,
  viewerContext: HomepageViewerSignals,
  fallbackReason: string,
): HomepagePageData {
  const limit = Math.min(HOMEPAGE_MAX_PAGE_SIZE, Math.max(1, query.limit));
  const snapshot = resolveFeedSnapshot({
    surface: "homepage",
    offers: [],
    dataAsOfYmd: new Date().toISOString().slice(0, 10),
    featureFlags: { fallback: true, reason: fallbackReason },
  });
  const page: HomepagePageData = {
    allActiveEntries: [],
    filteredEntries: [],
    pagedEntries: [],
    stores: [],
    totalActiveCount: 0,
    filteredCount: 0,
    offset: 0,
    priceAnomalyFilteredCount: 0,
    photoEligibleCount: 0,
    cardEligibleCount: 0,
    originalEligibleCount: 0,
    page: 1,
    limit,
    totalPages: 1,
    snapshot,
    viewerContext,
    usedPersonalizedRanking: false,
    fallbackReason,
    debugEntries: [],
    runtimeDiagnostics: {
      source: "fallback_feed",
      candidateCount: 0,
      appliedPromos: 0,
      rankingFactors: ["empty_safe_fallback"],
    },
  };
  emitObservabilitySignal({
    name: PRODUCT_HEALTH_METRICS.HOMEPAGE_FEED_OUTCOME,
    signalType: "event",
    dimensions: {
      [OBSERVABILITY_DIMENSIONS.OUTCOME]: "empty_failure",
      [OBSERVABILITY_DIMENSIONS.SURFACE]: "homepage",
      [OBSERVABILITY_DIMENSIONS.RANKING_MODE]: "empty_safe_fallback",
      [OBSERVABILITY_DIMENSIONS.FALLBACK_REASON_CLASS]: observabilityErrorClass(fallbackReason),
      [OBSERVABILITY_DIMENSIONS.FEED_SNAPSHOT_ID]: snapshot.feedSnapshotId,
    },
  });
  return page;
}

export function createEmptyHomepagePageData(
  query: HomepagePageQuery,
  fallbackReason: string,
): HomepagePageData {
  return emptyHomepageFeed(query, defaultHomepageViewerSignals(), fallbackReason);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error ?? "unknown_error");
}

function toRuntimeOfferRows(data: unknown): OfferRow[] {
  if (!Array.isArray(data)) return [];
  return data as OfferRow[];
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function firstDisplayText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

async function fetchDeterministicHomepageTestOffers(runId: string): Promise<OfferRow[]> {
  const supabase = getSupabaseAdmin();
  const safeRunId = runId.trim();
  if (!safeRunId) return [];

  const query = await supabase
    .from("offers_raw")
    .select(
      "id, import_id, store_id, source_type, extracted_name, normalized_name, comparable_group_key, duplicate_candidate_key, product_family_key, price_total, price_total_type, price_standard, price_after_sale, price_with_loyalty_card, has_loyalty_card_price, promo_type, brand, brand_type, category, subcategory, currency, pack_qty, pack_unit, pack_unit_qty, unit_base, unit_base_qty, valid_from, valid_to, unit_price_value, unit_price_unit, review_status, review_reason, pipeline_version, pipeline_note, multipack_count, multipack_item_qty, multipack_total_base_qty, image_url, candidate_image_url, approved_image_key, suggested_image_key, image_key, candidate_image_key, created_at",
    )
    .or(`extracted_name.ilike.%${safeRunId}%,normalized_name.ilike.%${safeRunId}%`)
    .order("id", { ascending: false })
    .limit(120);

  if (query.error) {
    throw new Error(`homepage_test_feed_query_failed: ${query.error.message}`);
  }

  const rawRows = toRuntimeOfferRows(query.data);
  const now = Date.now();
  return rawRows.filter((row) => {
    const validFrom = row.valid_from ? new Date(String(row.valid_from)).getTime() : null;
    const validTo = row.valid_to ? new Date(String(row.valid_to)).getTime() : null;
    if (validFrom != null && Number.isFinite(validFrom) && validFrom > now) return false;
    if (validTo != null && Number.isFinite(validTo) && validTo < now) return false;
    return true;
  });
}

function filterEntries(
  entries: HomepageOfferEntry[],
  query: HomepagePageQuery,
): HomepageOfferEntry[] {
  return entries.filter((entry) => {
    const offer = entry.view;

    if (
      query.store &&
      offer.store !== query.store &&
      offer.storeIdRaw !== query.store
    ) {
      return false;
    }
    if (query.cardOnly && !offer.hasCardPrice) return false;
    if (query.photoOnly && !offer.hasPhoto) return false;
    if (query.withOriginalOnly && !offer.hasComparableOriginal) return false;

    if (query.q) {
      const q = query.q.trim().toLowerCase();
      const haystack = [
        offer.title,
        offer.store,
        offer.brand,
        offer.category,
        offer.subcategory,
        offer.promoType,
        offer.brandType,
        ...(entry.raw.search_keywords ?? []),
        ...(entry.raw.editorial_keywords ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function buildFeedFromEntries(
  allActiveEntries: HomepageOfferEntry[],
  filteredEntries: HomepageOfferEntry[],
  query: HomepagePageQuery,
  priceAnomalyFilteredCount = 0,
): HomepageOffersFeed {
  const stores = [
    ...new Set(allActiveEntries.map((entry) => entry.view.store).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, "cs"));

  const page = Math.max(1, query.page);
  const limit = Math.min(HOMEPAGE_MAX_PAGE_SIZE, Math.max(1, query.limit));
  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / limit));
  const start = (Math.min(page, totalPages) - 1) * limit;

  return {
    allActiveEntries,
    filteredEntries,
    pagedEntries: filteredEntries.slice(start, start + limit),
    stores,
    totalActiveCount: allActiveEntries.length,
    filteredCount: filteredEntries.length,
    offset: start,
    priceAnomalyFilteredCount,
    photoEligibleCount: allActiveEntries.filter((entry) => entry.view.hasPhoto).length,
    cardEligibleCount: allActiveEntries.filter((entry) => entry.view.hasCardPrice).length,
    originalEligibleCount: allActiveEntries.filter((entry) => entry.view.hasComparableOriginal)
      .length,
    page: Math.min(page, totalPages),
    limit,
    totalPages,
  };
}

function toHomepageEntry(raw: OfferRow): HomepageOfferEntry | null {
  if (raw == null || typeof raw !== "object") {
    logHomeFeedRowDropped({
      id: null,
      reason: "malformed_row",
      missingFields: ["row"],
    });
    return null;
  }
  try {
    const view = getHomepageOfferView(raw);
    if (!view || view.href === "#") {
      logHomeFeedRowDropped({
        id: raw.id,
        reason: "missing_href",
        ...describeOfferRowGaps(raw),
      });
      return null;
    }
    return { raw, view };
  } catch (error) {
    const gaps = describeOfferRowGaps(raw);
    logHomeFeedRowDropped({
      id: raw.id,
      reason: "malformed_row",
      missingFields: gaps.missingFields,
      invalidFields: [...gaps.invalidFields, errorMessage(error)],
    });
    return null;
  }
}

function toSafeHomepageEntry(raw: OfferRow, index: number): HomepageOfferEntry | null {
  const regular = toHomepageEntry(raw);
  if (regular) return regular;

  const id = firstDisplayText(raw.id, `safe-${index}`);
  const title = firstDisplayText(raw.extracted_name, raw.normalized_name, `Nabidka ${id}`);
  const store = firstDisplayText(raw.store_id, "Obchod");
  if (!id || !title) return null;

  const currentPrice = toNullableNumber(raw.price_total);
  const originalPrice = toNullableNumber(raw.price_standard);
  const loyaltyPrice = toNullableNumber(raw.price_with_loyalty_card);
  const salePrice = toNullableNumber(raw.price_after_sale);
  const hasComparableOriginal =
    originalPrice != null && currentPrice != null && originalPrice > currentPrice;
  const view: HomepageOfferView = {
    id,
    href: hledaniOfferDetailHref(buildOfferSlug(raw)),
    title,
    imageUrl: typeof raw.image_url === "string" && raw.image_url.trim() ? raw.image_url.trim() : null,
    imageFallbackUrl: null,
    store,
    storeIdRaw: raw.store_id != null ? String(raw.store_id) : null,
    category: firstDisplayText(raw.category, raw.category_canonical),
    subcategory: firstDisplayText(raw.subcategory, raw.subcategory_canonical),
    brand: firstDisplayText(raw.brand, raw.brand_canonical),
    brandType: firstDisplayText(raw.brand_type),
    currentPrice,
    originalPrice,
    loyaltyPrice,
    salePrice,
    regularPrice: originalPrice,
    hasCardPrice: loyaltyPrice != null || raw.has_loyalty_card_price === true,
    priceLabel: "Aktualni cena",
    savings: hasComparableOriginal ? originalPrice - currentPrice : null,
    savingsPercent:
      hasComparableOriginal ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100) : null,
    promoType: firstDisplayText(raw.promo_type),
    promoBadge: null,
    promoBadgeType: null,
    promoBadgeConfidence: null,
    promoBadgeSource: null,
    promoBadgeReasonCodes: [],
    promoBadgeRankSupport: 0,
    validTo: raw.valid_to ?? null,
    isActiveToday: isOfferRowActiveForFeed(raw),
    hasPhoto: false,
    hasComparableOriginal,
    unitPriceValue: toNullableNumber(raw.unit_price_value),
    unitPriceUnit: firstDisplayText(raw.unit_price_unit),
    quantity: firstDisplayText(raw.pack_qty, raw.pack_unit_qty, raw.multipack_count),
    unit: firstDisplayText(raw.pack_unit, raw.unit_base),
    manualRank: null,
    featured: Boolean(raw.editorial_featured),
    highlightColor: null,
    urgencyState: "unknown",
    urgencyBadgeLabel: null,
    urgencyScoreComponent: 0,
    expirySourceType: raw.valid_to ? "item_explicit" : "unknown",
    expiryConfidence: raw.valid_to ? 1 : 0,
    effectiveValidTo: raw.valid_to ?? null,
  };
  return { raw, view };
}

function buildSafeFeedFromRawRows(
  rawRows: OfferRow[],
  query: HomepagePageQuery,
): HomepageOffersFeed {
  const activeEntries = rawRows
    .map(toSafeHomepageEntry)
    .filter((entry): entry is HomepageOfferEntry => entry != null);
  const filteredEntries = filterEntries(activeEntries, query);
  return buildFeedFromEntries(activeEntries, filteredEntries, query, 0);
}

function buildDebugEntries(
  entries: HomepageOfferEntry[],
  auditByOfferId: Map<string, HomepageRankAudit>,
  explanationByOfferId: Map<string, HomepageExplanationDecision>,
): HomepageDebugEntry[] {
  return entries
    .map((entry) => {
      const audit = auditByOfferId.get(String(entry.raw.id));
      if (!audit) return null;
      return {
        id: String(entry.raw.id),
        title: entry.view.title,
        reasons: audit.reasons,
        explanation: explanationByOfferId.get(String(entry.raw.id)) ?? null,
        score: audit.finalScore,
        audit,
      };
    })
    .filter((entry): entry is HomepageDebugEntry => entry != null);
}

async function loadSelfRankingEvents(offerIds: string[]): Promise<SelfRankingEvent[]> {
  if (offerIds.length === 0) return [];
  if (process.env.NODE_ENV === "test" || process.env.VITEST) return [];
  if (isProductionTrafficStopped()) return [];
  try {
    const fromIso = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await getSupabaseAdmin()
      .from("editorial_runtime_events")
      .select("entity_key, section_key, event_type, happened_at, payload")
      .in("entity_key", offerIds.slice(0, 180))
      .gte("happened_at", fromIso)
      .limit(240);
    if (error) return [];
    const events = ((data ?? []) as Array<{
      entity_key: string | null;
      section_key: string | null;
      event_type: string | null;
      happened_at: string | null;
      payload: Record<string, unknown> | null;
    }>)
      .map((row) => {
        const eventTypeRaw = String(row.payload?.runtime_event_type ?? row.event_type ?? "");
        const eventType =
          eventTypeRaw === "cta_click" || eventTypeRaw === "offer_clicked"
            ? "click"
            : eventTypeRaw === "watchlist_add"
              ? "watchlist_add"
              : eventTypeRaw;
        if (
          eventType !== "impression" &&
          eventType !== "click" &&
          eventType !== "detail_open" &&
          eventType !== "add_to_cart" &&
          eventType !== "watchlist_add" &&
          eventType !== "export" &&
          eventType !== "share" &&
          eventType !== "planner_accept" &&
          eventType !== "long_dwell"
        ) {
          return null;
        }
        const event: SelfRankingEvent = {
          offerId: String(row.entity_key ?? row.payload?.offer_id ?? ""),
          eventType,
          happenedAt: row.happened_at ?? new Date().toISOString(),
          position: typeof row.payload?.position === "number" ? row.payload.position : null,
          shelfKey: row.section_key ?? (typeof row.payload?.section_key === "string" ? row.payload.section_key : null),
          category: typeof row.payload?.category === "string" ? row.payload.category : null,
          segment: typeof row.payload?.persona === "string" ? row.payload.persona : null,
          viewerKey: typeof row.payload?.viewer_key === "string" ? row.payload.viewer_key : null,
          sponsored: row.payload?.sponsored === true || row.payload?.badge_source === "runtime_sponsored",
          synthetic: row.payload?.synthetic === true,
          bot: row.payload?.bot === true,
          source: typeof row.payload?.source === "string" ? row.payload.source : null,
        };
        return event;
      })
    return events.filter((event): event is SelfRankingEvent => event != null && String(event.offerId).trim() !== "");
  } catch {
    return [];
  }
}

async function fetchRawVisibleProbeRows(query: HomepagePageQuery): Promise<OfferRow[]> {
  if (isProductionTrafficStopped()) return [];
  if (process.env.SUPABASE_SHED_RECOVERY_READS !== "0") return [];
  try {
    const rawRows = await fetchAllOffersForHome(
      query.q,
      query.store,
      "",
      "date_desc",
      "",
      { activeOnly: true, enforcePublicImages: false, rowLimit: 40 },
    );
    console.info("[fetchAllOffersForHome] probe", {
      supabaseUrlHost: supabaseUrlHostSafe(),
      rowsRawFromSupabase: rawRows.length,
    });
    return rawRows;
  } catch (rawCountError) {
    logHomeFeedLoadError(rawCountError, { stage: "raw_count_probe" });
    return [];
  }
}

function isRelevanceSort(
  sort: HomepagePageQuery["sort"],
): sort is "relevance_desc" {
  return sort === "relevance_desc";
}

export async function loadHomepagePageData(
  query: HomepagePageQuery,
  viewerContextOverride?: HomepageViewerSignals,
): Promise<HomepagePageData> {
  release03Trace("loadHomepagePageData:start", {
    q: query.q,
    store: query.store,
    sort: query.sort,
    page: query.page,
    limit: query.limit,
  });
  let viewerContext = viewerContextOverride ?? null;
  if (!viewerContext) {
    try {
      viewerContext = await loadHomepageViewerSignals();
    } catch (error) {
      logHomepageServerError("HOMEPAGE_VIEWER_SIGNALS_FAILED", error);
      viewerContext = defaultHomepageViewerSignals();
    }
  }

  resetHomeFeedRowDropLogs();

  try {
    const runtimeContext = {
      persona: viewerContext.persona,
      experimentSeed: viewerContext.viewerKey ?? viewerContext.persona,
    } as const;
    const useTestFeed = query.testMode && query.testRunId.trim() !== "";
    let rawVisibleProbeRows: OfferRow[] = [];

    const feed = useTestFeed
      ? {
          offers: await applyOfferEditorial(
            await enrichOffersWithGenerationImageState(
              await fetchDeterministicHomepageTestOffers(query.testRunId),
            ),
            runtimeContext,
          ),
          metrics: {},
          dataAsOfYmd: new Date().toISOString().slice(0, 10),
        }
      : await fetchAllOffersForUserFeed(
          query.q,
          query.store,
          "",
          "date_desc",
          "",
          undefined,
          runtimeContext,
        );
    release03Trace("primaryFeed:loaded", {
      offers: feed.offers.length,
      dataAsOfYmd: feed.dataAsOfYmd,
    });

    const rawVisibleRowsFromSupabase = feed.offers.length;
    const validatedEntries = feed.offers
      .map(toHomepageEntry)
      .filter((entry): entry is HomepageOfferEntry => entry != null);
    const rowsAfterValidation = validatedEntries.length;
    const rowsDroppedByValidation = rawVisibleRowsFromSupabase - rowsAfterValidation;

    const loadedActiveEntries = validatedEntries.filter((entry) => {
      if (!entry.view.isActiveToday) {
        logHomeFeedRowDropped({
          id: entry.raw.id,
          reason: "inactive_today",
        });
        return false;
      }
      return true;
    });
    const rowsAfterDateFilter = loadedActiveEntries.length;

    const loadedCandidateEntries = loadedActiveEntries;
    const priceAnomalyFilteredCount = loadedActiveEntries.filter(
      (entry) => entry.view.currentPrice == null,
    ).length;
    const identityDedup = dedupeOffersByIdentity(loadedCandidateEntries.map((entry) => entry.raw));
    release03Trace("identityDedup:done", {
      canonicalCount: identityDedup.canonicalOffers.length,
      inputCount: identityDedup.stats.inputCount,
    });
    const canonicalIds = new Set(identityDedup.canonicalOffers.map((item) => String(item.offer.id)));
    const candidateEntries = loadedCandidateEntries.filter((entry) => {
      const keep = canonicalIds.has(String(entry.raw.id));
      if (!keep) {
        logHomeFeedRowDropped({
          id: entry.raw.id,
          reason: "dedupe_identity",
        });
      }
      return keep;
    });
    const rowsAfterDedupe = candidateEntries.length;
    const snapshot = resolveFeedSnapshot({
      surface: "homepage",
      offers: candidateEntries.map((entry) => entry.raw),
      dataAsOfYmd: feed.dataAsOfYmd,
      featureFlags: {
        sort: query.sort,
        persona: viewerContext.persona,
        sessionMemoryVersion: viewerContext.sessionMemoryVersion,
        testMode: useTestFeed,
      },
    });

    const relevanceRanked = rankHomepageOffers(
      candidateEntries.map((entry) => entry.raw),
      {
        persona: viewerContext.persona,
        cartQueries: viewerContext.cartQueries,
        watchlistProductKeys: viewerContext.watchlistProductKeys,
        watchlistProfiles: viewerContext.watchlistProfiles,
        clickHistory: viewerContext.clickHistory,
        todayYmd: feed.dataAsOfYmd,
      },
    );
    release03Trace("rankHomepageOffers:done", { count: relevanceRanked.length });
    const selfRankingEvents = await loadSelfRankingEvents(candidateEntries.map((entry) => String(entry.raw.id)));
    release03Trace("selfRankingEvents:loaded", { count: selfRankingEvents.length });
    const selfRankingModel = buildCtrSelfRankingModel({
      events: selfRankingEvents,
      rolloutBucket: "active",
    });
    const learnedRanked = applyCtrSelfRanking(relevanceRanked, selfRankingModel);
    release03Trace("selfRanking:applied", { count: learnedRanked.length });
    const orchestrated = applyHomepageConditionalOrchestration(learnedRanked, {
      viewer: viewerContext,
    });
    release03Trace("orchestration:done", { count: orchestrated.length });
    let ranked = await mergeHomepageSponsoredSlots(orchestrated, {
      viewer: viewerContext,
    });
    release03Trace("sponsoredSlots:done", { count: ranked.length });
    const homepageOrderEntry = await resolveContentValue(CMS_HOMEPAGE_OFFER_ORDER_KEY);
    const homepageOrder = parseHomepageOfferOrder(homepageOrderEntry.value);
    ranked = applyHomepageOfferOrder(
      ranked,
      homepageOrder.offerIds,
      (entry) => String(entry.offer.id),
    );
    release03Trace("editorialHomepageOrder:applied", {
      configuredCount: homepageOrder.offerIds.length,
      matchedCount: ranked.filter((entry) => homepageOrder.offerIds.includes(String(entry.offer.id))).length,
    });
    const explanationByOfferId = new Map(
      ranked.map((entry) => [
        String(entry.offer.id),
        resolveHomepageExplanation(entry, {
          persona: viewerContext.persona,
          userId: viewerContext.userId,
          viewerKey: viewerContext.viewerKey,
          cartSignalFresh: viewerContext.cartSignalFresh,
          watchlistEventFresh: viewerContext.watchlistCount > 0,
        }),
      ]),
    );

    const rankedOrder = new Map(
      ranked.map((entry, index) => [String(entry.offer.id), { index, audit: entry.audit }]),
    );

    const slotMetaByOfferId = new Map(
      ranked.map((entry) => [String(entry.offer.id), entry.slotMeta]),
    );

    const rankedEntries = [...candidateEntries].map((entry) => {
      const decision = explanationByOfferId.get(String(entry.raw.id));
      const slotMeta = slotMetaByOfferId.get(String(entry.raw.id));
      const withExplanation = decision
        ? {
            ...entry,
            raw: attachHomepageExplanationToOffer(entry.raw, decision),
          }
        : entry;
      return slotMeta ? { ...withExplanation, slotMeta } : withExplanation;
    }).sort((a, b) => {
      const rankedA = rankedOrder.get(String(a.raw.id));
      const rankedB = rankedOrder.get(String(b.raw.id));
      return (rankedA?.index ?? Number.MAX_SAFE_INTEGER) - (rankedB?.index ?? Number.MAX_SAFE_INTEGER);
    });

    const filteredEntries = filterEntries(rankedEntries, query);
    const rowsAfterSearch = filteredEntries.length;
    const orderedEntries = isRelevanceSort(query.sort)
      ? filteredEntries
      : sortHomepageEntries(filteredEntries, query.sort);
    const auditByOfferId = new Map(ranked.map((entry) => [String(entry.offer.id), entry.audit]));
    let finalFeed = buildFeedFromEntries(
      candidateEntries,
      orderedEntries,
      query,
      priceAnomalyFilteredCount,
    );
    let fallbackReason: string | null = null;

    if (
      !useTestFeed &&
      (finalFeed.totalActiveCount === 0 || (query.q && finalFeed.filteredCount === 0))
    ) {
      rawVisibleProbeRows = await fetchRawVisibleProbeRows(query);
    }

    if (
      !useTestFeed &&
      rawVisibleProbeRows.length > 0 &&
      (finalFeed.totalActiveCount === 0 || (query.q && finalFeed.filteredCount === 0))
    ) {
      fallbackReason = "raw_offers_visible_safe_cards_after_zero_pipeline";
      console.warn("[HOME_FEED_SAFE_RAW_FALLBACK]", {
        supabaseUrlHost: supabaseUrlHostSafe(),
        rawVisibleRowsFromSupabase: rawVisibleProbeRows.length,
        feedRowsAfterUserPipeline: rawVisibleRowsFromSupabase,
        rowsAfterValidation,
        rowsAfterDateFilter,
        rowsAfterDedupe,
        fallbackReason,
      });
      finalFeed = buildSafeFeedFromRawRows(rawVisibleProbeRows, query);
    }

    logHomeFeedCounts({
      rowsRawFromSupabase: rawVisibleProbeRows.length,
      rawVisibleRowsFromSupabase: Math.max(rawVisibleRowsFromSupabase, rawVisibleProbeRows.length),
      rowsAfterValidation,
      rowsDroppedByValidation,
      rowsAfterDateFilter,
      rowsAfterReviewFilter: "outputCount" in feed.metrics ? feed.metrics.outputCount : rowsAfterDateFilter,
      rowsAfterImageFilter: rowsAfterDateFilter,
      rowsAfterPriceFilter: rowsAfterDateFilter - priceAnomalyFilteredCount,
      rowsAfterSearch,
      rowsAfterDedupe,
      rowsAfterRanking: orderedEntries.length,
      page: finalFeed.page,
      limit: finalFeed.limit,
      offset: finalFeed.offset,
      itemsOnPage: finalFeed.pagedEntries.length,
      totalActiveCount: finalFeed.totalActiveCount,
      filteredCount: finalFeed.filteredCount,
      totalFiltered: finalFeed.filteredCount,
      totalPages: finalFeed.totalPages,
      totalActive: finalFeed.totalActiveCount,
      pipelineMode: getOfferPipelineMode(),
      supabaseUrlHost: supabaseUrlHostSafe(),
      loadError: null,
      fallbackReason,
    });

    if (
      Math.max(rawVisibleRowsFromSupabase, rawVisibleProbeRows.length) > 0 &&
      finalFeed.filteredCount === 0 &&
      !query.q
    ) {
      throw new Error("homepage_invariant_violation_visible_rows_collapsed_to_zero");
    }
    try {
      await persistPromoBadgeMetadata(finalFeed.pagedEntries);
      await recordPromoBadgeEvents(
        finalFeed.pagedEntries.map((entry, index) => ({
          offerId: String(entry.raw.id),
          eventType: "badge_generated",
          badgeType: entry.view.promoBadgeType,
          badgeSource: entry.view.promoBadgeSource,
          confidence: entry.view.promoBadgeConfidence,
          reasonCodes: entry.view.promoBadgeReasonCodes,
          position: index,
          source: "homepage",
          payload: {
            title: entry.view.title,
            has_badge: Boolean(entry.view.promoBadge),
          },
        })),
      );
    } catch (error) {
      console.warn("[loadHomepagePageData] promo badge persistence/events degraded:", error);
    }

    const appliedPromos = ranked.filter((entry) =>
      entry.audit.reasons.some((reason) => reason.startsWith("featured_") || reason.startsWith("sponsored_")),
    ).length;
    return {
      ...finalFeed,
      snapshot,
      viewerContext,
      usedPersonalizedRanking: true,
      fallbackReason,
      debugEntries: buildDebugEntries(finalFeed.pagedEntries, auditByOfferId, explanationByOfferId),
      runtimeDiagnostics: {
        source: useTestFeed ? "test_feed" : fallbackReason ? "fallback_feed" : "production_feed",
        candidateCount: candidateEntries.length,
        appliedPromos,
        rankingFactors: [
          `snapshot:${snapshot.feedSnapshotId}`,
          "ai_relevance",
          "cart_first",
          "watchlist",
          "click_history",
          `session_memory_v${viewerContext.sessionMemoryVersion}`,
          "featured",
          "sponsored_session_targeting",
          "manual_rank",
          "ctr_self_ranking",
          "orchestration",
          "expiry_urgency",
        ],
      },
    };
  } catch (error) {
    const primaryError = errorMessage(error);
    logHomeFeedLoadError(error, {
      stage: "primary_feed",
      q: query.q,
      store: query.store,
    });
    logHomepageServerError("HOMEPAGE_PRIMARY_FEED_FAILED", error, {
      q: query.q,
      store: query.store,
      sort: query.sort,
      page: query.page,
      limit: query.limit,
    });

    try {
      const fallbackFeed = await loadHomepageOffersFeed({
        ...query,
        sort: query.sort === "relevance_desc" ? "savings_desc" : query.sort,
      });

      const fallbackSnapshot = resolveFeedSnapshot({
        surface: "homepage",
        offers: fallbackFeed.allActiveEntries.map((entry) => entry.raw),
        dataAsOfYmd: new Date().toISOString().slice(0, 10),
        featureFlags: { fallback: true, sort: query.sort },
        explicitMixExplanation:
          "Homepage ranking pipeline failed; serving deterministic fallback feed with fallback_sort rankingFactors.",
      });

      emitObservabilitySignal({
        name: PRODUCT_HEALTH_METRICS.HOMEPAGE_FEED_OUTCOME,
        signalType: "event",
        dimensions: {
          [OBSERVABILITY_DIMENSIONS.OUTCOME]: "primary_fallback",
          [OBSERVABILITY_DIMENSIONS.SURFACE]: "homepage",
          [OBSERVABILITY_DIMENSIONS.PERSONALIZED_RANKING]: false,
          [OBSERVABILITY_DIMENSIONS.RANKING_MODE]: "fallback_sort",
          [OBSERVABILITY_DIMENSIONS.CANDIDATE_COUNT]: fallbackFeed.allActiveEntries.length,
          [OBSERVABILITY_DIMENSIONS.FALLBACK_REASON_CLASS]: observabilityErrorClass(primaryError),
          [OBSERVABILITY_DIMENSIONS.FEED_SNAPSHOT_ID]: fallbackSnapshot.feedSnapshotId,
        },
      });

      return {
        ...fallbackFeed,
        snapshot: fallbackSnapshot,
        viewerContext,
        usedPersonalizedRanking: false,
        fallbackReason: primaryError,
        debugEntries: [],
        runtimeDiagnostics: {
          source: "fallback_feed",
          candidateCount: fallbackFeed.allActiveEntries.length,
          appliedPromos: fallbackFeed.allActiveEntries.filter((entry) => entry.view.featured).length,
          rankingFactors: ["fallback_sort"],
        },
      };
    } catch (fallbackError) {
      const reason = `primary: ${primaryError}; fallback: ${errorMessage(fallbackError)}`;
      logHomeFeedLoadError(fallbackError, {
        stage: "fallback_feed",
        primaryError,
      });
      logHomepageServerError("HOMEPAGE_FALLBACK_FEED_FAILED", fallbackError, {
        primaryError,
        q: query.q,
        store: query.store,
        sort: query.sort,
        page: query.page,
        limit: query.limit,
      });
      logHomeFeedCounts({
        rowsRawFromSupabase: 0,
        rawVisibleRowsFromSupabase: 0,
        rowsAfterValidation: 0,
        rowsDroppedByValidation: 0,
        rowsAfterDateFilter: 0,
        rowsAfterReviewFilter: 0,
        rowsAfterImageFilter: 0,
        rowsAfterPriceFilter: 0,
        rowsAfterSearch: 0,
        rowsAfterDedupe: 0,
        rowsAfterRanking: 0,
        page: query.page,
        limit: query.limit,
        offset: 0,
        itemsOnPage: 0,
        totalActiveCount: 0,
        filteredCount: 0,
        totalFiltered: 0,
        totalPages: 1,
        totalActive: 0,
        pipelineMode: getOfferPipelineMode(),
        supabaseUrlHost: supabaseUrlHostSafe(),
        loadError: reason,
        fallbackReason: reason,
      });
      return emptyHomepageFeed(query, viewerContext, reason);
    }
  }
}
