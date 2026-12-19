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
import { categoryGroups } from "@/lib/homeCategoryOrder";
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
import { HomePriceDropsLive } from "./HomePriceDropsLive";
import { HomeShoppingListPanel } from "./HomeShoppingListPanel";
import { HOME_LANDING } from "./homeCopy";
import landing from "./homeLanding.module.css";
import styles from "./page.module.css";

type FetchStatus = "pending" | "ok" | "error";

type HomeOffersLiveContextValue = {
  view: HomeOffersViewState;
  offerSavingsById: Record<string, number>;
  retryOffers: () => void;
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
  const [retryNonce, setRetryNonce] = useState(0);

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
  }, [initialStatusDateYmd, retryNonce]);

  const sourceView = useMemo(() => resolveHomeOffersViewState({
    initialOffers,
    initialUnavailable,
    initialProductCardsByOfferId,
    initialStatusDateYmd,
    fetchStatus,
    fetched,
  }), [initialOffers, initialUnavailable, initialProductCardsByOfferId, initialStatusDateYmd, fetchStatus, fetched]);
  const view = useMemo(() => ({...sourceView, offers: categoryGroups(sourceView.offers).flat()}), [sourceView]);
  const offerSavingsById = useMemo(() => buildHomeOfferSavingsById(view.offers), [view.offers]);

  const retryOffers = () => {
    setFetched(null);
    setFetchStatus("pending");
    setRetryNonce((nonce) => nonce + 1);
  };

  return <HomeOffersLiveContext.Provider value={{ view, offerSavingsById, retryOffers }}>{children}</HomeOffersLiveContext.Provider>;
}

export function useHomeOffersLive(): HomeOffersLiveContextValue {
  const context = useContext(HomeOffersLiveContext);
  if (!context) throw new Error("useHomeOffersLive musí být použit uvnitř HomeLandingLiveProvider");
  return context;
}

type OffersProps = { feedTitle: string; feedLead: string; showImageDebug?: boolean };

export function HomeLandingOffers({ feedTitle, feedLead, showImageDebug = false }: OffersProps) {
  const { view, retryOffers } = useHomeOffersLive();
  const loading = view.phase === "loading";
  const feedState = view.phase === "live" ? "live" : view.phase === "loading" ? "loading" : view.phase === "unavailable" ? "unavailable" : "empty";
  const hasOffers = view.offers.length > 0;
  // The homepage catalog displays at most one 5×5 page, including during SSR.
  const currentOffers = view.offers.slice(0, 25);
  return (
    <>
      {view.snapshotAsOf ? <p role="status" className={landing.snapshotNotice}>Záložní přehled z databáze k {view.snapshotAsOf.split("-").reverse().join(".")}. Živá aktualizace cen je dočasně nedostupná; platnost každé nabídky se kontroluje zvlášť.</p> : null}
      {hasOffers ? <HomeRecommendedProductsBlock offers={view.offers} productCardsByOfferId={view.productCardsByOfferId} statusDateYmd={view.statusDateYmd} unavailable={view.unavailable} loading={loading} /> : null}
      {!loading && !view.unavailable ? <HomePriceDropsLive offers={view.offers} /> : null}
      {hasOffers ? <section className={styles.resultsBlock} aria-labelledby="home-results-heading"><h2 id="home-results-heading" className={styles.resultsHeading}>{feedTitle}</h2><p className={styles.resultsLead}>{feedLead}</p></section> : null}
      <div hidden={loading} className={styles.resultCount} role="status" data-home-feed-state={feedState}>
        {loading ? null : view.phase === "unavailable" ? <>
          <strong>Aktuální nabídky se nepodařilo načíst.</strong> Zkuste to znovu. Pokud problém přetrvá, jde o nedostupnost datové služby, nikoli o prázdný katalog.
          {" "}<button type="button" onClick={retryOffers}>Zkusit znovu</button>
        </> : view.phase === "empty" ? <>V databázi teď nejsou žádné aktuální letákové nabídky.</> : <>V tomto výběru: <strong>{currentOffers.length}</strong> {nabidkySlovo(currentOffers.length)}</>}
      </div>
      {hasOffers ? <HomeOfferCarousel offers={currentOffers} statusDateYmd={view.statusDateYmd} productCardsByOfferId={view.productCardsByOfferId} maxCards={25} grid unavailable={view.unavailable} loading={loading} showImageDebug={showImageDebug} ariaLabel="Aktuální nabídky" /> : null}
      {hasOffers ? <p className={landing.feedAdFormatsNote}>{HOME_LANDING.feedAdFormatsNote}</p> : null}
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
