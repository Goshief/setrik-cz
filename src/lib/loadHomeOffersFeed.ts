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
const OFFER_LOAD_TIMEOUT_MS = 15_000;
const OFFER_LOAD_ATTEMPTS = 2;
const OFFER_RETRY_DELAY_MS = 250;
const ALLOW_EMPTY_STATIC_BUILD_ENV = "HOMEPAGE_ALLOW_EMPTY_STATIC_BUILD";

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mustFailClosed(search: string, page: "home" | "hledani"): boolean {
  return (
    page === "home" &&
    search.trim() === "" &&
    process.env[ALLOW_EMPTY_STATIC_BUILD_ENV] !== "1"
  );
}

async function loadOffersWithRetry(
  search: string,
  sqlSort: ReturnType<typeof mapFeedSortToHomeOffersSort>,
  rowLimit: number,
  rejectEmptyDefaultFeed: boolean,
): Promise<UserFeedBundle> {
  let lastError: unknown = new Error("offers load failed");

  for (let attempt = 1; attempt <= OFFER_LOAD_ATTEMPTS; attempt += 1) {
    try {
      const bundle = await withTimeout(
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
      if (rejectEmptyDefaultFeed && bundle.offers.length === 0) {
        throw new Error("homepage_default_feed_returned_zero_offers");
      }
      return bundle;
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

  if (page === "hledani" && search.trim() === "") {
    return { offers, feedMetrics, errorMessage, errorDetail };
  }

  const missingDbConfig = !isSupabaseConfigured();
  const failClosed = mustFailClosed(search, page);

  const sqlSort = mapFeedSortToHomeOffersSort(feedSort);
  const rowLimit = page === "home"
    ? HOME_QUERY_LIMIT
    : rowLimitForFeedSort(feedSort);

  try {
    if (missingDbConfig) {
      throw new Error("homepage_database_not_configured");
    } else {
      const bundle = await loadOffersWithRetry(
        search,
        sqlSort,
        rowLimit,
        failClosed,
      );
      offers = sortOffersForFeedMode(bundle.offers, feedSort);
      if (page === "home") {
        offers = prioritizeHomepageOffers(offers).slice(0, HOME_DISPLAY_LIMIT);
      } else if (feedSort === "savings_desc") {
        offers = offers.slice(0, 200);
      }
      feedMetrics = bundle.metrics;
      if (
        page === "home" &&
        search.trim() === "" &&
        offers.length === 0 &&
        process.env[ALLOW_EMPTY_STATIC_BUILD_ENV] === "1"
      ) {
        console.warn(
          `[HomeFeed] empty default feed accepted only because ${ALLOW_EMPTY_STATIC_BUILD_ENV}=1; this artifact must not be deployed`,
        );
      }
    }
  } catch (error) {
    if (failClosed) {
      throw new Error(
        `homepage_default_feed_unavailable: ${serializeUnknownError(error)}`,
        { cause: error },
      );
    }
    errorMessage = "Nepodařilo se načíst nabídky. Zkuste to prosím znovu.";
    if (process.env.NODE_ENV === "development") {
      errorDetail = serializeUnknownError(error);
    }
  }

  return { offers, feedMetrics, errorMessage, errorDetail };
}

/**
 * React `cache` sdílí stejný Promise pouze uvnitř jednoho serverového renderu.
 * Není to globální ani časově neomezená cache.
 */
export const loadHomeOffersFeed = cache(loadHomeOffersFeedUncached);
