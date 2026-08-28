import Link from "next/link";
import {
  aggregateProductSavingsKc,
  savingsVersusReferenceKc,
} from "@/lib/shoppingListOfferBestPrice";
import { stableOfferIdString } from "@/lib/offerId";
import { loadHomeOffersFeed } from "@/lib/loadHomeOffersFeed";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import {
  HLEDANI_PAGE,
  HLEDANI_RESULTS_CARDS,
  HOME_LANDING,
  HOME_SEARCH_RESULTS,
} from "./homeCopy";
import { LegalNotice } from "@/components/LegalNotice";
import { formatQueryForSeoDisplay } from "@/lib/searchSeo";
import { HledaniQuickSummary } from "./HledaniQuickSummary";
import { HledaniOfferCards } from "./HledaniOfferCards";
import { HledaniEsterkaTop } from "./HledaniEsterkaTop";
import { HledaniLegalSummary } from "./HledaniLegalSummary";
import { HomeTopBar } from "./HomeTopBar";
import { HomeMainKpiCard } from "./HomeMainKpiCard";
import { SearchResultsHeader } from "./SearchResultsHeader";
import { HomeSearchOnly } from "./HomeSearchOnly";
import { HomeEsterkaPreview } from "./HomeEsterkaPreview";
import { HomeNabidkovaKartaPreview } from "./HomeNabidkovaKartaPreview";
import { HomeHowItWorks } from "./HomeHowItWorks";
import { HomeHero } from "./HomeHero";
import { HomeEsterkaPremiumStrip } from "./HomeEsterkaPremiumStrip";
import { HomeCartStrip } from "./HomeCartStrip";
import { HomeOfferCarousel } from "./HomeOfferCarousel";
import { HomePremiumFeedCta } from "./HomePremiumFeedCta";
import { HomeTrustStrip } from "./HomeTrustStrip";
import { HomeShoppingListPanel } from "./HomeShoppingListPanel";
import type { FeedSortMode } from "@/lib/feedSort";
import type { HledaniCardFilter, HledaniTimingFilter } from "@/lib/hledaniUrl";
import { buildHledaniHref } from "@/lib/hledaniUrl";
import { HledaniRedBar } from "./HledaniRedBar";
import { HledaniSearchBar } from "./HledaniSearchBar";
import { HledaniFilterChips } from "./HledaniFilterChips";
import { HledaniResultsDeck } from "./HledaniResultsDeck";
import { HledaniPremiumUpsell } from "./HledaniPremiumUpsell";
import { HledaniDetailDrawer } from "./HledaniDetailDrawer";
import landing from "./homeLanding.module.css";
import hledaniStyles from "./hledaniPage.module.css";
import styles from "./page.module.css";
import { buildOfferSlug } from "@/lib/offerSlug";
import type { ProductCardData } from "@/components/prehled/types";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import { offerCardMapKey } from "@/lib/offerId";
import { resolveContentEntriesWithStatus } from "@/lib/content";
import {
  CMS_HOME_BLOCKS_KEY,
  enabledHomeBlocks,
  parseHomeBlocks,
} from "@/lib/cmsHomepageBlocks";
import { SearchPageTracker } from "@/components/analytics/SearchPageTracker";

function nabidkySlovo(n: number): string {
  if (n === 1) return "nabídka";
  if (n >= 2 && n <= 4) return "nabídky";
  return "nabídek";
}

type Props = {
  /** Fulltext pro feed (stejné jako dřív `search` na `/`) */
  search: string;
  feedSort: FeedSortMode;
  /** Kde se feed vykresluje — řazení v UI jen na /hledani */
  page: "home" | "hledani";
  cardFilter?: HledaniCardFilter;
  timingFilter?: HledaniTimingFilter;
  detailSlug?: string;
};

export async function HomeFeedView({
  search,
  feedSort,
  page,
  cardFilter = "",
  timingFilter = "",
  detailSlug = "",
}: Props) {
  const homeBundle = page === "home"
    ? await resolveContentEntriesWithStatus([
        "home.landing.hero_title",
        "home.landing.hero_subtitle",
        "home.landing.hero_cta",
        "home.landing.feed_title",
        "home.landing.feed_lead",
        "home.landing.footer_note",
        CMS_HOME_BLOCKS_KEY,
      ])
    : null;
  const homeContent = homeBundle?.entries ?? null;
  const homeBlocks = homeBundle
    ? enabledHomeBlocks(
        parseHomeBlocks(
          homeBundle.unavailable ? null : homeBundle.entries[CMS_HOME_BLOCKS_KEY]?.value,
        ).doc,
      )
    : [];
  const heroBlock = homeBlocks.find((block) => block.type === "hero");
  const feedBlock = homeBlocks.find((block) => block.type === "feed");
  const noteBlock = homeBlocks.find((block) => block.type === "note");
  // On CMS load error keep legacy string keys (safe fallback ≠ empty config).
  const heroTitle =
    heroBlock?.title ?? homeContent?.["home.landing.hero_title"]?.value;
  const heroSubtitle =
    heroBlock?.subtitle ?? homeContent?.["home.landing.hero_subtitle"]?.value;
  const heroCta =
    heroBlock?.ctaLabel ?? homeContent?.["home.landing.hero_cta"]?.value;
  const heroCtaHref = heroBlock?.ctaHref ?? "/hledani";
  const feedTitle =
    feedBlock?.title ??
    homeContent?.["home.landing.feed_title"]?.value ??
    HOME_LANDING.feedSectionTitle;
  const feedLead =
    feedBlock?.subtitle ??
    homeContent?.["home.landing.feed_lead"]?.value ??
    HOME_LANDING.feedSectionLead;
  const footerNote =
    noteBlock?.text ??
    homeContent?.["home.landing.footer_note"]?.value ??
    HOME_LANDING.footerLeafletDisclaimer;
  const showHero = homeBundle?.unavailable
    ? true
    : heroBlock == null
      ? true
      : heroBlock.enabled;
  const showFeedSection = homeBundle?.unavailable
    ? true
    : feedBlock == null
      ? true
      : feedBlock.enabled;
  const {
    offers: loadedOffers,
    feedMetrics,
    errorMessage,
    errorDetail,
  } = await loadHomeOffersFeed(search, feedSort, page);

  const offers = loadedOffers;

  const missingDbConfig = !isSupabaseConfigured();

  const statusDate = new Date().toISOString().slice(0, 10);

  const exportParams = new URLSearchParams();
  if (search) exportParams.set("search", search);
  if (page === "hledani") exportParams.set("sort", feedSort);
  const exportCsvHref = `/api/offers/export${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  console.info(`[setrik-products] rows=${offers.length}`);
  const homeTableSavingsKc = Math.round(aggregateProductSavingsKc(offers));
  const showStrongKpi = offers.length > 0 && homeTableSavingsKc > 0;

  const hasSearchQuery = search.trim().length > 0;
  const hledaniBaseHref = buildHledaniHref({
    q: search,
    sort: feedSort,
    card: cardFilter,
    timing: timingFilter,
  });
  const detailOffer =
    page === "hledani" && detailSlug
      ? offers.find((o) => buildOfferSlug(o) === detailSlug) ?? null
      : null;

  const productCardsByOfferId: Record<string, ProductCardData> = {};
  for (let i = 0; i < offers.length; i++) {
    const o = offers[i]!;
    productCardsByOfferId[offerCardMapKey(o)] = mapOfferRowToProductCard(
      o,
      i,
      statusDate,
    );
  }
  const detailProductCard: ProductCardData | null =
    detailOffer != null
      ? mapOfferRowToProductCard(detailOffer, 0, statusDate)
      : null;

  const queryDisplay = hasSearchQuery ? formatQueryForSeoDisplay(search) : "";

  const isLandingHome = page === "home" && !hasSearchQuery;
  const hledaniFullChrome = page === "hledani" && hasSearchQuery;

  const offerSavingsById: Record<string, number> = {};
  for (const o of offers) {
    const id = stableOfferIdString(o.id);
    if (!id) continue;
    const s = savingsVersusReferenceKc(o);
    if (s > 0) offerSavingsById[id] = s;
  }

  const containerClass = [
    styles.container,
    !isLandingHome && offers.length > 0 ? styles.containerStickyCtaPad : "",
    isLandingHome ? styles.containerLanding : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={styles.page}>
      {hasSearchQuery ? (
        <SearchPageTracker
          query={search}
          resultCount={offers.length}
          pathname={page === "home" ? "/" : "/hledani"}
        />
      ) : null}
      <div className={containerClass}>
        {missingDbConfig ? (
          <p className={styles.dbBanner} role="status">
            Chybí připojení k databázi — tabulka nabídek se nenačte. Zkontrolujte{" "}
            <code>.env.local</code>.
          </p>
        ) : null}

        {isLandingHome ? (
          <div className={styles.landingBleedTop}>
            <HomeTopBar
              variant="landing"
              todaySavingsKc={homeTableSavingsKc}
              showSavings={showStrongKpi}
            />
            {showHero ? (
              <HomeHero
                title={heroTitle}
                subtitle={heroSubtitle}
                cta={heroCta}
                ctaHref={heroCtaHref}
                highlighted={heroBlock?.highlighted}
                sponsored={heroBlock?.sponsored}
              />
            ) : null}
          </div>
        ) : !hledaniFullChrome ? (
          <HomeTopBar />
        ) : null}

        {page === "hledani" ? (
          <>
            {hledaniFullChrome ? <HledaniRedBar /> : null}
            <HledaniSearchBar
              defaultQuery={search}
              sort={feedSort}
              cardFilter={cardFilter}
              timingFilter={timingFilter}
            />
            {hledaniFullChrome ? (
              <HledaniFilterChips
                query={search}
                currentSort={feedSort}
                cardFilter={cardFilter}
                timingFilter={timingFilter}
              />
            ) : null}
          </>
        ) : null}

        {!isLandingHome && hasSearchQuery && !hledaniFullChrome ? (
          <SearchResultsHeader queryDisplay={queryDisplay} />
        ) : null}

        {!isLandingHome && !hasSearchQuery ? (
          <HomeMainKpiCard
            amountKc={homeTableSavingsKc}
            showStrongNumber={showStrongKpi}
          />
        ) : null}

        {hasSearchQuery && !hledaniFullChrome ? <HledaniLegalSummary /> : null}

        {hasSearchQuery && !hledaniFullChrome ? <HledaniEsterkaTop /> : null}

        {hasSearchQuery && !hledaniFullChrome ? (
          <HledaniQuickSummary
            amountKc={homeTableSavingsKc}
            showStrongNumber={showStrongKpi}
          />
        ) : null}

        {!hledaniFullChrome && page !== "hledani" ? (
          <HomeSearchOnly
            defaultSearch={search}
            variant={isLandingHome ? "landing" : "default"}
          />
        ) : null}

        {isLandingHome ? <HomeEsterkaPremiumStrip /> : null}
        <div className={isLandingHome ? landing.homeContentGrid : undefined}>
          <div className={isLandingHome ? landing.homeContentMain : undefined}>
        {isLandingHome ? (
          <HomeCartStrip offerSavingsById={offerSavingsById} />
        ) : null}

        <section
          className={styles.resultsBlock}
          aria-labelledby="home-results-heading"
        >
          <h2 id="home-results-heading" className={styles.resultsHeading}>
            {hasSearchQuery
              ? HLEDANI_RESULTS_CARDS.sectionHeading
              : isLandingHome && showFeedSection
                ? feedTitle
                : HOME_SEARCH_RESULTS.heading}
          </h2>
          <p className={styles.resultsLead}>
            {hasSearchQuery
              ? HLEDANI_RESULTS_CARDS.sectionLead
              : isLandingHome && showFeedSection
                ? feedLead
                : HOME_SEARCH_RESULTS.lead}
          </p>
        </section>

        {!errorMessage && (
          <p className={styles.resultCount} role="status">
            V tomto výběru: <strong>{offers.length}</strong>{" "}
            {nabidkySlovo(offers.length)}
            {offers.length >= 200 ? " (limit dotazu 200)" : ""}
            {process.env.NODE_ENV === "development" && feedMetrics ? (
              <>
                {" "}
                · pipeline: vstup {feedMetrics.inputCount}, po filtru{" "}
                {feedMetrics.outputCount}, expirováno{" "}
                {feedMetrics.blockedByReason.expired}, duplicity −
                {feedMetrics.duplicateDropped}, režim{" "}
                <code>{feedMetrics.pipelineMode}</code>
              </>
            ) : null}
          </p>
        )}

        {isLandingHome ? (
          <HomeOfferCarousel
            offers={offers}
            statusDateYmd={statusDate}
            productCardsByOfferId={productCardsByOfferId}
            showImageDebug={process.env.NODE_ENV === "development"}
          />
        ) : hledaniFullChrome ? (
          <>
            <HledaniResultsDeck
              offers={offers}
              statusDateYmd={statusDate}
              cardFilter={cardFilter}
              timingFilter={timingFilter}
              detailBaseHref={hledaniBaseHref}
              productCardsByOfferId={productCardsByOfferId}
            />
            <HledaniPremiumUpsell />
          </>
        ) : (
          <HledaniOfferCards
            offers={offers}
            statusDateYmd={statusDate}
            detailBaseHref={hledaniBaseHref}
          />
        )}

        {page === "hledani" && detailOffer ? (
          <HledaniDetailDrawer
            offer={detailOffer}
            statusDateYmd={statusDate}
            closeHref={hledaniBaseHref}
            productCard={detailProductCard}
          />
        ) : null}

        {isLandingHome ? (
          <p className={landing.feedAdFormatsNote}>
            {HOME_LANDING.feedAdFormatsNote}
          </p>
        ) : null}

        {errorMessage && (
          <div className={styles.error}>
            <p>{errorMessage}</p>
            {errorDetail ? (
              <pre className={styles.errorDetail}>{errorDetail}</pre>
            ) : null}
          </div>
        )}

        {!errorMessage && offers.length === 0 && (
          <div className={styles.empty}>
            {missingDbConfig
              ? "Bez databáze feed nenabereme — zkontrolujte připojení."
              : search.trim()
                ? "Pro tohle hledání nemáme v datech žádnou nabídku — zkuste jiný dotaz nebo počkejte na další letáky."
                : "Zadejte výraz výše — uvidíte orientační porovnání, kde dává smysl nabídku řešit a kde ne."}
          </div>
        )}

        {isLandingHome ? <HomePremiumFeedCta /> : null}
        {isLandingHome ? <HomeTrustStrip /> : null}
          </div>
          {isLandingHome ? <HomeShoppingListPanel offers={offers} /> : null}
        </div>

        {!isLandingHome ? <HomeEsterkaPreview /> : null}

        {!errorMessage && !isLandingHome ? (
          <HomeNabidkovaKartaPreview offers={offers} />
        ) : null}

        <HomeHowItWorks />

        <footer className={styles.siteFooter}>
          <LegalNotice className={styles.homeFooterDisclaimer} />
          {hledaniFullChrome ? (
            <p className={hledaniStyles.footerHledani}>
              {HLEDANI_PAGE.footerDisclaimer}
            </p>
          ) : null}
          {isLandingHome ? (
            <p className={styles.footerLeaflet}>
              {footerNote}
            </p>
          ) : null}
          <div className={styles.siteFooterLinks}>
            <Link href="/admin">Nástroje (admin)</Link>
            <span aria-hidden="true"> · </span>
            <a href="/api/health">API health</a>
            <span aria-hidden="true"> · </span>
            <a href={exportCsvHref}>CSV (aktuální výběr)</a>
            <span aria-hidden="true"> · </span>
            <Link href="/podminky">Podmínky užívání</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
