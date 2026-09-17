import { getOfferPipelineMode } from "@/domain/offers/env";
import { runUserFacingOfferPipeline } from "@/domain/offers/userFacingPipeline";
import {
  fetchOffersForUserFeedWithAbortSignal,
  type UserFeedBundle,
} from "@/lib/fetchOffersUserFeed";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  type FeedSortMode,
  mapFeedSortToHomeOffersSort,
  rowLimitForFeedSort,
} from "@/lib/feedSort";
import { sortOffersForFeedMode } from "@/lib/sortOffersForFeed";
import { prioritizeHomepageOffers } from "@/lib/prioritizeHomepageOffers";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { filterRecoveryOfferRows } from "@/lib/recoveryCatalogRuntime";
import { todayYmdInPrague } from "@/lib/pragueDate";

export type HomeOffersFeedResult = {
  offers: OfferRow[];
  feedMetrics: UserFeedBundle["metrics"] | null;
  errorMessage: string;
  errorDetail: string;
  /** True when the offers database could not be queried. Empty success is false. */
  unavailable: boolean;
};

function serializeUnknownError(error: unknown): string {
  if (error == null) return String(error);
  if (typeof error === "string") return error;
  if (error instanceof AggregateError) {
    const parts = error.errors.map((e, i) => `[${i}] ${serializeUnknownError(e)}`);
    return `AggregateError: ${error.message}\n${parts.join("\n")}`;
  }
  if (error instanceof Error) {
    const base = `${error.name}: ${error.message}`;
    const anyErr = error as Error & {
      code?: string;
      details?: string;
      hint?: string;
    };
    const extra = [anyErr.code, anyErr.details, anyErr.hint]
      .filter(Boolean)
      .join(" | ");
    return extra ? `${base} (${extra})` : base;
  }
  if (typeof error === "object") {
    try {
      const o = error as Record<string, unknown>;
      const keys = Object.getOwnPropertyNames(o);
      const pick: Record<string, unknown> = {};
      for (const k of keys) {
        const v = o[k];
        if (typeof v === "string" || typeof v === "number" || v == null)
          pick[k] = v;
      }
      const s = JSON.stringify(pick, null, 0);
      if (s !== "{}") return s;
    } catch {
      /* fall through */
    }
  }
  return String(error);
}

function logHomeLoadError(error: unknown) {
  console.error("[HomeFeed] load failed:", serializeUnknownError(error));
  if (error instanceof Error && error.stack) {
    console.error("[HomeFeed] stack:", error.stack);
  }
  console.error("[HomeFeed] raw object:", error);
}

export function withTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const controller = new AbortController();
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      controller.abort();
      reject(new Error(`${label} timeout after ${timeoutMs}ms`));
    }, timeoutMs);
    operation(controller.signal)
      .then((v) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(v);
      })
      .catch((err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      });
  });
}

const HOME_DISPLAY_LIMIT = 40;
const HOME_QUERY_LIMIT = 40;
const OFFER_LOAD_TIMEOUT_MS = 8_000;
// Do not amplify a database outage: one bounded attempt per server render.
const OFFER_LOAD_ATTEMPTS = 1;
const OFFER_RETRY_DELAY_MS = 250;
const RECOVERY_HOME_CACHE_TTL_MS = 30_000;

type RecoveryHomeCacheEntry = {
  expiresAt: number;
  promise: Promise<HomeOffersFeedResult>;
};

const recoveryHomeCache = new Map<string, RecoveryHomeCacheEntry>();

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadOffersWithRetry(
  search: string,
  sqlSort: ReturnType<typeof mapFeedSortToHomeOffersSort>,
  rowLimit: number,
): Promise<UserFeedBundle> {
  let lastError: unknown = new Error("offers load failed");

  for (let attempt = 1; attempt <= OFFER_LOAD_ATTEMPTS; attempt += 1) {
    try {
      return await withTimeout(
        (signal) =>
          fetchOffersForUserFeedWithAbortSignal(
            signal,
            search,
            "",
            "",
            sqlSort,
            "",
            rowLimit,
          ),
        OFFER_LOAD_TIMEOUT_MS,
        "offers",
      );
    } catch (error) {
      lastError = error;
      logHomeLoadError(error);
      if (attempt < OFFER_LOAD_ATTEMPTS) {
        console.warn(
          `[HomeFeed] retrying offers load (${attempt + 1}/${OFFER_LOAD_ATTEMPTS})`,
        );
        await wait(OFFER_RETRY_DELAY_MS);
      }
    }
  }

  throw lastError;
}

function bundledRecoveryFeed(
  search: string,
  feedSort: FeedSortMode,
  page: "home" | "hledani",
): HomeOffersFeedResult | null {
  const prepared = runUserFacingOfferPipeline(
    filterRecoveryOfferRows({ search }),
    todayYmdInPrague(),
    getOfferPipelineMode(),
  );
  if (prepared.offers.length === 0) return null;

  let offers = sortOffersForFeedMode(
    enrichOffersWithCardImageUrls(prepared.offers),
    feedSort,
  );
  if (page === "home") {
    offers = prioritizeHomepageOffers(offers).slice(0, HOME_DISPLAY_LIMIT);
  } else if (feedSort === "savings_desc") {
    offers = offers.slice(0, 200);
  }

  return {
    offers,
    feedMetrics: {
      ...prepared.metrics,
      outputCount: offers.length,
    },
    errorMessage: "",
    errorDetail: "",
    unavailable: false,
  };
}

/** Implementace bez request-scoped memoizace, exportovaná pro testy timeoutu. */
export async function loadHomeOffersFeedUncached(
  search: string,
  feedSort: FeedSortMode,
  page: "home" | "hledani" = "home",
): Promise<HomeOffersFeedResult> {
  let offers: OfferRow[] = [];
  let feedMetrics: UserFeedBundle["metrics"] | null = null;
  let errorMessage = "";
  let errorDetail = "";
  let unavailable = false;

  if (page === "hledani" && search.trim() === "") {
    return { offers, feedMetrics, errorMessage, errorDetail, unavailable };
  }

  const missingDbConfig = !isSupabaseConfigured();
  const sqlSort = mapFeedSortToHomeOffersSort(feedSort);
  const rowLimit =
    page === "home" ? HOME_QUERY_LIMIT : rowLimitForFeedSort(feedSort);

  try {
    if (missingDbConfig) {
      throw new Error("homepage_database_not_configured");
    }

    const bundle = await loadOffersWithRetry(search, sqlSort, rowLimit);
    offers = sortOffersForFeedMode(bundle.offers, feedSort);
    if (page === "home") {
      offers = prioritizeHomepageOffers(offers).slice(0, HOME_DISPLAY_LIMIT);
    } else if (feedSort === "savings_desc") {
      offers = offers.slice(0, 200);
    }
    feedMetrics = bundle.metrics;

    if (offers.length === 0) {
      const bundled = bundledRecoveryFeed(search, feedSort, page);
      if (bundled) {
        console.warn(
          "[HomeFeed] database catalog empty; serving bundled recovery offers",
        );
        return bundled;
      }
    }

    if (page === "home" && search.trim() === "" && offers.length === 0) {
      console.warn(
        "[HomeFeed] default homepage feed is empty; rendering homepage fallback product/category blocks",
      );
    }
  } catch (error) {
    const bundled = bundledRecoveryFeed(search, feedSort, page);
    if (bundled) {
      console.warn(
        "[HomeFeed] database unreadable; serving bundled recovery offers:",
        serializeUnknownError(error),
      );
      return bundled;
    }

    unavailable = true;
    logHomeLoadError(error);
    // Homepage má vlastní produktové/kategoriální fallbacky. Výpadek feedu proto
    // nesmí shodit celou homepage ani skrýt tyto bloky.
    if (!(page === "home" && search.trim() === "")) {
      errorMessage = "Nepodařilo se načíst nabídky. Zkuste to prosím znovu.";
    }
    if (process.env.NODE_ENV === "development") {
      errorDetail = serializeUnknownError(error);
    }
  }

  return { offers, feedMetrics, errorMessage, errorDetail, unavailable };
}

async function loadHomeOffersFeedWithRecoveryCache(
  search: string,
  feedSort: FeedSortMode,
  page: "home" | "hledani" = "home",
): Promise<HomeOffersFeedResult> {
  const recoveryMode = process.env.SUPABASE_SHED_RECOVERY_READS !== "0";
  const isDefaultHomepage = page === "home" && search.trim() === "";

  if (!recoveryMode || !isDefaultHomepage) {
    return loadHomeOffersFeedUncached(search, feedSort, page);
  }

  const key = `home:${feedSort}`;
  const now = Date.now();
  const cached = recoveryHomeCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.promise;
  }

  const promise = loadHomeOffersFeedUncached(search, feedSort, page);
  recoveryHomeCache.set(key, {
    expiresAt: now + RECOVERY_HOME_CACHE_TTL_MS,
    promise,
  });

  // Keep the in-isolate cache bounded even if more sort modes are added later.
  if (recoveryHomeCache.size > 16) {
    const oldestKey = recoveryHomeCache.keys().next().value;
    if (oldestKey) recoveryHomeCache.delete(oldestKey);
  }

  return promise;
}

/**
 * React `cache` sdílí stejný Promise uvnitř jednoho serverového renderu.
 * Recovery cache navíc po 30 s sdílí defaultní homepage load napříč requesty
 * v rámci stejného Worker isolate, aby souběžné návštěvy nezvyšovaly DB I/O.
 */
export const loadHomeOffersFeed = cache(loadHomeOffersFeedWithRecoveryCache);
