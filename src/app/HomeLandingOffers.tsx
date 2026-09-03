"use client";

import { useEffect, useMemo, useState } from "react";
import type { ProductCardData } from "@/components/prehled/types";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  HOME_OFFERS_API_PATH,
  nabidkySlovo,
  resolveHomeOffersViewState,
  type HomeOffersApiResponse,
} from "@/lib/homeOffersLive";
import { HomeRecommendedProductsBlock } from "./HomeCenitoBlocks";
import { HomeOfferCarousel } from "./HomeOfferCarousel";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";
import styles from "./page.module.css";

type FetchStatus = "pending" | "ok" | "error";

type Props = {
  initialOffers: OfferRow[];
  initialUnavailable: boolean;
  initialProductCardsByOfferId: Record<string, ProductCardData>;
  initialStatusDateYmd: string;
  feedTitle: string;
  feedLead: string;
  showImageDebug?: boolean;
};

function isHomeOffersApiResponse(value: unknown): value is HomeOffersApiResponse {
  if (typeof value !== "object" || value == null) return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.offers) && typeof record.unavailable === "boolean";
}

export function HomeLandingOffers({
  initialOffers,
  initialUnavailable,
  initialProductCardsByOfferId,
  initialStatusDateYmd,
  feedTitle,
  feedLead,
  showImageDebug = false,
}: Props) {
  const [fetchStatus, setFetchStatus] = useState<FetchStatus>("pending");
  const [fetched, setFetched] = useState<HomeOffersApiResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadLiveOffers() {
      try {
        const response = await fetch(HOME_OFFERS_API_PATH, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`home_offers_http_${response.status}`);
        const payload: unknown = await response.json();
        if (cancelled) return;
        if (!isHomeOffersApiResponse(payload)) {
          throw new Error("home_offers_invalid_payload");
        }
        setFetched({
          offers: payload.offers,
          unavailable: payload.unavailable,
          statusDateYmd:
            typeof payload.statusDateYmd === "string" && payload.statusDateYmd
              ? payload.statusDateYmd
              : initialStatusDateYmd,
          productCardsByOfferId: payload.productCardsByOfferId ?? {},
        });
        setFetchStatus("ok");
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        void error;
        setFetchStatus("error");
      }
    }

    void loadLiveOffers();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [initialStatusDateYmd]);

  const view = useMemo(
    () =>
      resolveHomeOffersViewState({
        initialOffers,
        initialUnavailable,
        initialProductCardsByOfferId,
        initialStatusDateYmd,
        fetchStatus,
        fetched,
      }),
    [
      initialOffers,
      initialUnavailable,
      initialProductCardsByOfferId,
      initialStatusDateYmd,
      fetchStatus,
      fetched,
    ],
  );

  const loading = view.phase === "loading";
  const feedState =
    view.phase === "live"
      ? "live"
      : view.phase === "loading"
        ? "loading"
        : view.phase === "unavailable"
          ? "unavailable"
          : "empty";

  return (
    <>
      <HomeRecommendedProductsBlock
        offers={view.offers}
        productCardsByOfferId={view.productCardsByOfferId}
        unavailable={view.unavailable}
        loading={loading}
      />

      <section className={styles.resultsBlock} aria-labelledby="home-results-heading">
        <h2 id="home-results-heading" className={styles.resultsHeading}>
          {feedTitle}
        </h2>
        <p className={styles.resultsLead}>{feedLead}</p>
      </section>

      <p className={styles.resultCount} role="status" data-home-feed-state={feedState}>
        {loading ? (
          <>Načítáme nabídky…</>
        ) : view.phase === "unavailable" ? (
          <>Aktuální produkty jsou dočasně nedostupné.</>
        ) : view.phase === "empty" ? (
          <>V databázi teď nejsou žádné aktuální letákové nabídky.</>
        ) : (
          <>
            V tomto výběru: <strong>{view.offers.length}</strong>{" "}
            {nabidkySlovo(view.offers.length)}
            {view.offers.length >= 200 ? " (limit dotazu 200)" : ""}
          </>
        )}
      </p>

      <HomeOfferCarousel
        offers={view.offers}
        statusDateYmd={view.statusDateYmd}
        productCardsByOfferId={view.productCardsByOfferId}
        showImageDebug={showImageDebug}
        unavailable={view.unavailable}
        loading={loading}
      />
      <p className={landing.feedAdFormatsNote}>{HOME_LANDING.feedAdFormatsNote}</p>
    </>
  );
}
