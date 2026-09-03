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

    if (page === "home" && search.trim() === "" && offers.length === 0) {
      console.warn(
        "[HomeFeed] default homepage feed is empty; rendering homepage fallback product/category blocks",
      );
    }
  } catch (error) {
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

/**
 * React `cache` sdílí stejný Promise pouze uvnitř jednoho serverového renderu.
 * Není to globální ani časově neomezená cache.
 */
export const loadHomeOffersFeed = cache(loadHomeOffersFeedUncached);
