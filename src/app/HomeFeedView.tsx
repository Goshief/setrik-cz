import Link from "next/link";
import { aggregateProductSavingsKc } from "@/lib/shoppingListOfferBestPrice";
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
import {
  HomeCartStripLive,
  HomeLandingLiveProvider,
  HomeLandingOffers,
  HomeLeafletsBlockLive,
  HomeShoppingListPanelLive,
} from "./HomeLandingOffers";
import { HomePremiumFeedCta } from "./HomePremiumFeedCta";
import { HomeTrustStrip } from "./HomeTrustStrip";
import { HomeCategoriesBlock } from "./HomeCenitoBlocks";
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

function nabidkySlovo(n: number): string {
  if (n === 1) return "nabídka";
  if (n >= 2 && n <= 4) return "nabídky";
  return "nabídek";
}

type Props = {
  search: string;
  feedSort: FeedSortMode;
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
  const heroTitle = heroBlock?.title ?? homeContent?.["home.landing.hero_title"]?.value;
  const heroSubtitle = heroBlock?.subtitle ?? homeContent?.["home.landing.hero_subtitle"]?.value;
  const heroCta = heroBlock?.ctaLabel ?? homeContent?.["home.landing.hero_cta"]?.value;
  const heroCtaHref = heroBlock?.ctaHref ?? "/hledani";
  const feedTitle = feedBlock?.title ?? homeContent?.["home.landing.feed_title"]?.value ?? HOME_LANDING.feedSectionTitle;
  const feedLead = feedBlock?.subtitle ?? homeContent?.["home.landing.feed_lead"]?.value ?? HOME_LANDING.feedSectionLead;
  const footerNote = noteBlock?.text ?? homeContent?.["home.landing.footer_note"]?.value ?? HOME_LANDING.footerLeafletDisclaimer;
  const showHero = homeBundle?.unavailable ? true : heroBlock == null ? true : heroBlock.enabled;
  const showFeedSection = homeBundle?.unavailable ? true : feedBlock == null ? true : feedBlock.enabled;
  const { offers: loadedOffers, feedMetrics, errorMessage, errorDetail, unavailable: feedUnavailable } = await loadHomeOffersFeed(search, feedSort, page);
  const offers = loadedOffers;
  const missingDbConfig = !isSupabaseConfigured();
  const statusDate = new Date().toISOString().slice(0, 10);
  console.info(`[setrik-products] rows=${offers.length}`);
  const homeTableSavingsKc = Math.round(aggregateProductSavingsKc(offers));
  const showStrongKpi = offers.length > 0 && homeTableSavingsKc > 0;
  const hasSearchQuery = search.trim().length > 0;
  const hledaniBaseHref = buildHledaniHref({ q: search, sort: feedSort, card: cardFilter, timing: timingFilter });
  const detailOffer = page === "hledani" && detailSlug ? offers.find((o) => buildOfferSlug(o) === detailSlug) ?? null : null;
  const productCardsByOfferId: Record<string, ProductCardData> = {};
  for (let i = 0; i < offers.length; i++) {
    const o = offers[i]!;
    productCardsByOfferId[offerCardMapKey(o)] = mapOfferRowToProductCard(o, i, statusDate);
  }
  const detailProductCard: ProductCardData | null = detailOffer != null ? mapOfferRowToProductCard(detailOffer, 0, statusDate) : null;
  const queryDisplay = hasSearchQuery ? formatQueryForSeoDisplay(search) : "";
  const isLandingHome = page === "home" && !hasSearchQuery;
  const hledaniFullChrome = page === "hledani" && hasSearchQuery;
  const containerClass = [styles.container, !isLandingHome && offers.length > 0 ? styles.containerStickyCtaPad : "", isLandingHome ? styles.containerLanding : ""].filter(Boolean).join(" ");

  return (
    <div className={styles.page}>
      <div className={containerClass}>
        {missingDbConfig ? <p className={styles.dbBanner} role="status">Chybí připojení k databázi — tabulka nabídek se nenačte. Zkontrolujte{" "}<code>.env.local</code>.</p> : null}
        {!isLandingHome && !hledaniFullChrome ? <HomeTopBar /> : null}

        {page === "hledani" ? <>{hledaniFullChrome ? <HledaniRedBar /> : null}<HledaniSearchBar defaultQuery={search} sort={feedSort} cardFilter={cardFilter} timingFilter={timingFilter} />{hledaniFullChrome ? <HledaniFilterChips query={search} currentSort={feedSort} cardFilter={cardFilter} timingFilter={timingFilter} /> : null}</> : null}
        {!isLandingHome && hasSearchQuery && !hledaniFullChrome ? <SearchResultsHeader queryDisplay={queryDisplay} /> : null}
        {!isLandingHome && !hasSearchQuery ? <HomeMainKpiCard amountKc={homeTableSavingsKc} showStrongNumber={showStrongKpi} /> : null}
        {hasSearchQuery && !hledaniFullChrome ? <HledaniLegalSummary /> : null}
        {hasSearchQuery && !hledaniFullChrome ? <HledaniEsterkaTop /> : null}
        {hasSearchQuery && !hledaniFullChrome ? <HledaniQuickSummary amountKc={homeTableSavingsKc} showStrongNumber={showStrongKpi} /> : null}
        {!hledaniFullChrome && page !== "hledani" && !isLandingHome ? <HomeSearchOnly defaultSearch={search} variant="default" /> : null}

        {isLandingHome ? (
          <HomeLandingLiveProvider
            initialOffers={offers}
            initialUnavailable={feedUnavailable}
            initialProductCardsByOfferId={productCardsByOfferId}
            initialStatusDateYmd={statusDate}
          >
            <div className={landing.homeContentGrid}>
              <div className={landing.homeContentMain}>
                {showHero ? <HomeHero title={heroTitle} subtitle={heroSubtitle} cta={heroCta} ctaHref={heroCtaHref} highlighted={heroBlock?.highlighted} sponsored={heroBlock?.sponsored} /> : null}
                <section className={landing.smartRow} aria-label="Chytré plánování nákupů">
                  <div className={landing.smartCard}>
                    <span className={landing.smartEyebrow}>Šetřík vám usnadní nákup</span>
                    <h2>Chytrý nákupní plán</h2>
                    <p>Propojte svůj nákupní seznam s aktuálními letákovými nabídkami a porovnejte orientační ceny na jednom místě.</p>
                    <div className={landing.smartActions}>
                      <Link href="/plan-nakupu" className={landing.smartPrimary}>Vytvořit plán →</Link>
                      <Link href="/akce" className={landing.smartSecondary}>Prohlédnout nabídky</Link>
                    </div>
                  </div>
                  <div className={landing.savingCard}>
                    <span className={landing.savingLabel}>Nakupujte s přehledem</span>
                    <strong>Porovnejte nabídky</strong>
                    <p>Zobrazené rozdíly v cenách jsou orientační. Podmínky si ověřte u obchodníka.</p>
                    <Link href="/muj-nakupni-seznam">Můj nákupní seznam →</Link>
                  </div>
                </section>
                <HomeCategoriesBlock embedded />
                <HomeCartStripLive />
                <HomeLandingOffers
                  feedTitle={showFeedSection ? feedTitle : HOME_SEARCH_RESULTS.heading}
                  feedLead={showFeedSection ? feedLead : HOME_SEARCH_RESULTS.lead}
                  showImageDebug={process.env.NODE_ENV === "development"}
                />
                {errorMessage ? <div className={styles.error}><p>{errorMessage}</p>{errorDetail ? <pre className={styles.errorDetail}>{errorDetail}</pre> : null}</div> : null}
                <HomePremiumFeedCta />
                <HomeEsterkaPremiumStrip />
                <HomeTrustStrip />
              </div>
              <div className={landing.homeSidebarColumn}>
                <HomeShoppingListPanelLive />
              </div>
            </div>
            <HomeHowItWorks />
            <HomeLeafletsBlockLive />
          </HomeLandingLiveProvider>
        ) : (
          <>
            <div>
              <div>
                <section className={styles.resultsBlock} aria-labelledby="home-results-heading">
                  <h2 id="home-results-heading" className={styles.resultsHeading}>{hasSearchQuery ? HLEDANI_RESULTS_CARDS.sectionHeading : HOME_SEARCH_RESULTS.heading}</h2>
                  <p className={styles.resultsLead}>{hasSearchQuery ? HLEDANI_RESULTS_CARDS.sectionLead : HOME_SEARCH_RESULTS.lead}</p>
                </section>
                {!errorMessage && (
                  <p className={styles.resultCount} role="status" data-home-feed-state="live">
                    <>V tomto výběru: <strong>{offers.length}</strong>{" "}{nabidkySlovo(offers.length)}{offers.length >= 200 ? " (limit dotazu 200)" : ""}</>
                    {process.env.NODE_ENV === "development" && feedMetrics ? <>{" "}· pipeline: vstup {feedMetrics.inputCount}, po filtru {feedMetrics.outputCount}, expirováno {feedMetrics.blockedByReason.expired}, duplicity −{feedMetrics.duplicateDropped}, režim <code>{feedMetrics.pipelineMode}</code></> : null}
                  </p>
                )}
                {hledaniFullChrome ? <><HledaniResultsDeck offers={offers} statusDateYmd={statusDate} cardFilter={cardFilter} timingFilter={timingFilter} detailBaseHref={hledaniBaseHref} productCardsByOfferId={productCardsByOfferId} /><HledaniPremiumUpsell /></> : <HledaniOfferCards offers={offers} statusDateYmd={statusDate} detailBaseHref={hledaniBaseHref} />}
                {page === "hledani" && detailOffer ? <HledaniDetailDrawer offer={detailOffer} statusDateYmd={statusDate} closeHref={hledaniBaseHref} productCard={detailProductCard} /> : null}
                {errorMessage ? <div className={styles.error}><p>{errorMessage}</p>{errorDetail ? <pre className={styles.errorDetail}>{errorDetail}</pre> : null}</div> : null}
                {!errorMessage && offers.length === 0 ? <div className={styles.empty}>{missingDbConfig ? "Bez databáze feed nenabereme — zkontrolujte připojení." : search.trim() ? "Pro tohle hledání nemáme v datech žádnou nabídku — zkuste jiný dotaz nebo počkejte na další letáky." : "Zadejte výraz výše — uvidíte orientační porovnání, kde dává smysl nabídku řešit a kde ne."}</div> : null}
              </div>
            </div>
            <HomeEsterkaPreview />
            {!errorMessage ? <HomeNabidkovaKartaPreview offers={offers} /> : null}
            <HomeHowItWorks />
          </>
        )}

        <footer className={styles.siteFooter}>
          <LegalNotice className={styles.homeFooterDisclaimer} />
          {hledaniFullChrome ? <p className={hledaniStyles.footerHledani}>{HLEDANI_PAGE.footerDisclaimer}</p> : null}
          {isLandingHome ? <p className={styles.footerLeaflet}>{footerNote}</p> : null}
          <div className={styles.siteFooterLinks}>
            <Link href="/podminky">Podmínky užívání</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
