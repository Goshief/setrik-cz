"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import type { ProductCardData } from "@/components/prehled/types";
import type { OfferRow } from "@/lib/offerDisplay";
import { ACTIVE_LEAFLETS_API_PATH, type ActiveLeaflet } from "@/lib/activeLeaflet";
import {
  HOME_OFFERS_API_PATH,
  buildHomeOfferSavingsById,
  nabidkySlovo,
  resolveHomeOffersViewState,
  type HomeOffersApiResponse,
  type HomeOffersViewState,
} from "@/lib/homeOffersLive";
import { HomeCartStrip } from "./HomeCartStrip";
import { HomeLeafletsBlock, HomeRecommendedProductsBlock } from "./HomeCenitoBlocks";
import { HomeOfferCarousel } from "./HomeOfferCarousel";
import { isDbTrue } from "@/lib/offerDisplay";
import { HomePriceDropsLive } from "./HomePriceDropsLive";
import { HomeShoppingListPanel } from "./HomeShoppingListPanel";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";
import styles from "./page.module.css";

type FetchStatus = "pending" | "ok" | "error";

type HomeOffersLiveContextValue = {
  view: HomeOffersViewState;
  offerSavingsById: Record<string, number>;
  sponsoredEnabled: boolean;
};

const HomeOffersLiveContext = createContext<HomeOffersLiveContextValue | null>(null);

type ProviderProps = PropsWithChildren<{
  initialOffers: OfferRow[];
  initialUnavailable: boolean;
  initialProductCardsByOfferId: Record<string, ProductCardData>;
  initialStatusDateYmd: string;
}>;

function isHomeOffersApiResponse(value: unknown): value is HomeOffersApiResponse {
  if (typeof value !== "object" || value == null) return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.offers) && typeof record.unavailable === "boolean";
}

function isActiveLeafletDto(value: unknown): value is ActiveLeaflet {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.retailerId === "string" &&
    typeof row.retailerName === "string" &&
    typeof row.title === "string" &&
    typeof row.validFrom === "string" &&
    typeof row.validTo === "string" &&
    typeof row.validLabel === "string" &&
    typeof row.href === "string" &&
    row.href.startsWith("/letaky/") &&
    !row.href.includes("/nabidky/") &&
    !row.href.includes("/obchody/")
  );
}

export function HomeLandingLiveProvider({
  initialOffers,
  initialUnavailable,
  initialProductCardsByOfferId,
  initialStatusDateYmd,
  children,
}: ProviderProps) {
  const [fetchStatus, setFetchStatus] = useState<FetchStatus>("pending");
  const [fetched, setFetched] = useState<HomeOffersApiResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    async function loadLiveOffers() {
      try {
        const response = await fetch(HOME_OFFERS_API_PATH, { signal: controller.signal, cache: "no-store" });
        const payload: unknown = await response.json().catch(() => null);
        if (cancelled) return;
        if (!isHomeOffersApiResponse(payload)) throw new Error(response.ok ? "home_offers_invalid_payload" : `home_offers_http_${response.status}`);
        setFetched({
          offers: payload.offers,
          unavailable: payload.unavailable,
          statusDateYmd: typeof payload.statusDateYmd === "string" && payload.statusDateYmd ? payload.statusDateYmd : initialStatusDateYmd,
          productCardsByOfferId: payload.productCardsByOfferId ?? {},
          snapshotAsOf: typeof payload.snapshotAsOf === "string" ? payload.snapshotAsOf : undefined,
          sponsoredEnabled: payload.sponsoredEnabled === true,
        });
        setFetchStatus("ok");
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        void error;
        setFetchStatus("error");
      }
    }
    void loadLiveOffers();
    return () => { cancelled = true; controller.abort(); };
  }, [initialStatusDateYmd]);

  const view = useMemo(() => resolveHomeOffersViewState({
    initialOffers,
    initialUnavailable,
    initialProductCardsByOfferId,
    initialStatusDateYmd,
    fetchStatus,
    fetched,
  }), [initialOffers, initialUnavailable, initialProductCardsByOfferId, initialStatusDateYmd, fetchStatus, fetched]);
  const offerSavingsById = useMemo(() => buildHomeOfferSavingsById(view.offers), [view.offers]);

  const sponsoredEnabled = fetchStatus === "ok" && fetched?.sponsoredEnabled === true && !view.snapshotAsOf;
  return <HomeOffersLiveContext.Provider value={{ view, offerSavingsById, sponsoredEnabled }}>{children}</HomeOffersLiveContext.Provider>;
}

export function useHomeOffersLive(): HomeOffersLiveContextValue {
  const context = useContext(HomeOffersLiveContext);
  if (!context) throw new Error("useHomeOffersLive musí být použit uvnitř HomeLandingLiveProvider");
  return context;
}

type OffersProps = { feedTitle: string; feedLead: string; showImageDebug?: boolean };

export function HomeLandingOffers({ feedTitle, feedLead, showImageDebug = false }: OffersProps) {
  const { view, sponsoredEnabled } = useHomeOffersLive();
  const sponsoredOffers = sponsoredEnabled ? view.offers.filter((offer) => isDbTrue(offer.homepage_sponsored)).slice(0, 4) : [];
  const loading = view.phase === "loading";
  const feedState = view.phase === "live" ? "live" : view.phase === "loading" ? "loading" : view.phase === "unavailable" ? "unavailable" : "empty";
  return (
    <>
      {view.snapshotAsOf ? <p role="status" className={landing.snapshotNotice}>Záložní přehled z databáze k {view.snapshotAsOf.split("-").reverse().join(".")}. Živá aktualizace cen je dočasně nedostupná; platnost každé nabídky se kontroluje zvlášť.</p> : null}
      {sponsoredOffers.length > 0 ? (
        <section className={landing.homeSponsoredSection} aria-labelledby="home-sponsored-heading">
          <h2 className={landing.homeSponsoredHeading} id="home-sponsored-heading">Sponzorované produkty</h2>
          <p className={landing.homeSponsoredNote}>Placená zvýraznění aktuálních nabídek.</p>
          <HomeOfferCarousel offers={sponsoredOffers} statusDateYmd={view.statusDateYmd} productCardsByOfferId={view.productCardsByOfferId} maxCards={4} ariaLabel="Sponzorované nabídky" sponsored />
        </section>
      ) : null}
      <HomeRecommendedProductsBlock offers={view.offers} productCardsByOfferId={view.productCardsByOfferId} unavailable={view.unavailable} loading={loading} />
      {!loading && !view.unavailable ? <HomePriceDropsLive offers={view.offers} /> : null}
      <section className={styles.resultsBlock} aria-labelledby="home-results-heading"><h2 id="home-results-heading" className={styles.resultsHeading}>{feedTitle}</h2><p className={styles.resultsLead}>{feedLead}</p></section>
      <p className={styles.resultCount} role="status" data-home-feed-state={feedState}>
        {loading ? <>Načítáme nabídky…</> : view.phase === "unavailable" ? <>Aktuální produkty jsou dočasně nedostupné.</> : view.phase === "empty" ? <>V databázi teď nejsou žádné aktuální letákové nabídky.</> : <>V tomto výběru: <strong>{view.offers.length}</strong> {nabidkySlovo(view.offers.length)}{view.offers.length >= 200 ? " (limit dotazu 200)" : ""}</>}
      </p>
      <HomeOfferCarousel offers={view.offers} statusDateYmd={view.statusDateYmd} productCardsByOfferId={view.productCardsByOfferId} showImageDebug={showImageDebug} unavailable={view.unavailable} loading={loading} />
      <p className={landing.feedAdFormatsNote}>{HOME_LANDING.feedAdFormatsNote}</p>
    </>
  );
}

export function HomeCartStripLive() {
  const { offerSavingsById } = useHomeOffersLive();
  return <HomeCartStrip offerSavingsById={offerSavingsById} />;
}

export function HomeShoppingListPanelLive() {
  const { view } = useHomeOffersLive();
  return <HomeShoppingListPanel offers={view.offers} />;
}

export function HomeLeafletsBlockLive() {
  const [leaflets, setLeaflets] = useState<ActiveLeaflet[]>([]);
  const [status, setStatus] = useState<FetchStatus>("pending");
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${ACTIVE_LEAFLETS_API_PATH}?limit=200`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as { leaflets?: unknown; unavailable?: unknown } | null;
        if (!payload || !Array.isArray(payload.leaflets) || typeof payload.unavailable !== "boolean") throw new Error("invalid_leaflet_payload");
        const safe = payload.leaflets.filter(isActiveLeafletDto);
        setLeaflets(safe);
        setUnavailable(payload.unavailable);
        setStatus("ok");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLeaflets([]);
        setUnavailable(true);
        setStatus("error");
      });
    return () => controller.abort();
  }, []);

  return <HomeLeafletsBlock leaflets={leaflets} unavailable={unavailable || status === "error"} loading={status === "pending"} />;
}
