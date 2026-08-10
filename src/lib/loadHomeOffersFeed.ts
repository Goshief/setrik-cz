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

const DISPLAY_LIMIT = 200;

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

  const sqlSort = mapFeedSortToHomeOffersSort(feedSort);
  const rowLimit = rowLimitForFeedSort(feedSort);

  try {
    if (missingDbConfig) {
      /* nabídky zůstanou [] */
    } else {
      const offersResult = await withTimeout(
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
          30_000,
          "offers",
        )
        .then((bundle) => ({ ok: true as const, bundle }))
        .catch((reason) => ({ ok: false as const, reason }));

      if (offersResult.ok) {
        offers = sortOffersForFeedMode(offersResult.bundle.offers, feedSort);
        if (page === "home") {
          offers = prioritizeHomepageOffers(offers);
        }
        if (feedSort === "savings_desc") {
          offers = offers.slice(0, DISPLAY_LIMIT);
        }
        feedMetrics = offersResult.bundle.metrics;
      } else {
        logHomeLoadError(offersResult.reason);
        if (process.env.NODE_ENV === "development") {
          errorDetail = serializeUnknownError(offersResult.reason);
        }
      }
    }
  } catch (error) {
    logHomeLoadError(error);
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
