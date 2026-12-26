import { BeansTaskMarker } from "@/components/BeansTaskMarker";
import { cache } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import {
  type OfferDetailLoadResult,
  loadOfferDetailById,
} from "@/lib/loadOfferDetail";
import { parseOfferIdFromSlugParam } from "@/lib/offerSlug";
import { buildOfferDetailContext } from "@/lib/offerDetailContext";
import { fetchSameProductOffersForDetail } from "@/lib/fetchSameProductOffersForDetail";
import { fetchProductAlternatives } from "@/lib/fetchProductAlternatives";
import {
  fetchOfferPriceHistoryBatch,
  mergePriceHistorySnapshots,
} from "@/lib/offerPriceHistory";
import { buildOfferPriceInsight } from "@/lib/offerPriceInsight";
import { buildOfferDetailMetadata } from "@/lib/offerDetailSeo";
import { resolveApprovedPublicProductPathForOffer } from "@/lib/publicSeoSnapshot";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { PriceAlertControl } from "@/app/produkt/[slug]/PriceAlertControl";
import { OfferDetailHero } from "./OfferDetailHero";
import { toPublicOffer } from "@/lib/publicOfferApi";
import { OfferDetailSections } from "./OfferDetailSections";
import { OfferDetailInsights } from "./OfferDetailInsights";
import { OfferDetailStructuredData } from "./OfferDetailStructuredData";
import styles from "./page.module.css";

type PageProps = { params: Promise<{ slug: string }> };

// Nabídky se průběžně importují a mění stav. Detail proto nesmí zůstat
// zafixovaný jako starý 404 nebo stará verze nabídky na CDN/edge cache.
export const dynamic = "force-dynamic";
export const revalidate = 0;

const loadCachedOfferDetail = cache((offerId: string, todayYmd: string) =>
  loadOfferDetailById(offerId, todayYmd),
);

function reportAndThrow(result: Extract<OfferDetailLoadResult, { kind: "error" }>): never {
  console.error("[offer-detail] load failed", {
    offerId: result.offerId,
    code: result.error.code,
    message: result.error.message,
    details: result.error.details,
    hint: result.error.hint,
  });
  throw new Error(`OFFER_DETAIL_LOAD_FAILED:${result.error.code}`);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const offerId = parseOfferIdFromSlugParam(slug);
  if (!offerId) notFound();

  const result = await loadCachedOfferDetail(offerId, todayYmdInPrague());
  if (result.kind === "error") reportAndThrow(result);
  if (result.kind === "not_found" || result.kind === "unavailable" || result.kind === "expired") {
    const stable = await resolveApprovedPublicProductPathForOffer(offerId).catch(() => null);
    if (stable) permanentRedirect(stable);
    if (result.kind === "unavailable" && result.reason === "future") redirect("/nabidky/verejne/" + encodeURIComponent(slug));
    if (result.kind !== "expired") notFound();
  }

  const vm = result.viewModel;
  if (slug !== vm.identity.canonicalSlug) redirect(vm.identity.canonicalPath);
  const meta = buildOfferDetailMetadata(vm, result.kind === "expired");
  const stable = await resolveApprovedPublicProductPathForOffer(offerId).catch(() => null);
  return stable ? { ...meta, alternates: { canonical: stable } } : meta;
}

export default async function NabidkyDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const offerId = parseOfferIdFromSlugParam(slug);
  if (!offerId) notFound();

  const todayYmd = todayYmdInPrague();
  const result = await loadCachedOfferDetail(offerId, todayYmd);
  if (result.kind === "error") reportAndThrow(result);
  if (result.kind === "not_found" || result.kind === "unavailable" || result.kind === "expired") {
    const stable = await resolveApprovedPublicProductPathForOffer(offerId).catch(() => null);
    if (stable) permanentRedirect(stable);
    if (result.kind === "unavailable" && result.reason === "future") redirect("/nabidky/verejne/" + encodeURIComponent(slug));
    if (result.kind !== "expired") notFound();
  }

  const vm = result.viewModel;
  if (slug !== vm.identity.canonicalSlug) redirect(vm.identity.canonicalPath);

  const expired = result.kind === "expired";
  const [comparableOffers, alternatives] = expired
    ? [[], []]
    : await Promise.all([
        fetchSameProductOffersForDetail(vm.shopping.offer, todayYmd),
        fetchProductAlternatives(vm.shopping.offer, todayYmd),
      ]);

  const context = buildOfferDetailContext(vm.shopping.offer, comparableOffers, todayYmd);
  const historyViews = expired
    ? new Map()
    : await fetchOfferPriceHistoryBatch([
        vm.shopping.offer,
        ...comparableOffers,
      ]).catch(() => new Map());
  const priceHistorySnapshots = mergePriceHistorySnapshots(historyViews.values());
  const priceInsight = buildOfferPriceInsight(
    priceHistorySnapshots,
    vm.pricing.mainPriceKc,
  );

  const productKey = String(
    vm.shopping.offer.product_family_key ??
      vm.shopping.offer.comparable_group_key ??
      vm.shopping.offer.id,
  );

  return (
    <div className={styles.page}>
      <OfferDetailStructuredData viewModel={vm} />
      <main
        className={styles.detail}
        data-testid="offer-detail-page"
        data-offer-id={vm.identity.offerId}
        data-list-key={vm.shopping.listKey}
      >
        <BeansTaskMarker task="offer_detail" />
        <OfferDetailHero viewModel={vm} expired={expired} />
        {!expired ? (
          <PriceAlertControl
            productKey={productKey}
            comparisonKey={vm.shopping.offer.comparable_group_key}
            productName={vm.identity.name}
            currentPrice={vm.pricing.mainPriceKc}
            storeName={vm.identity.storeName}
            imageUrl={vm.identity.imageUrl}
            validTo={vm.validity.validTo}
          />
        ) : null}
        <OfferDetailSections viewModel={vm} context={context} shoppingOffers={comparableOffers.map(toPublicOffer)} />
        {!expired ? (
          <OfferDetailInsights
            productName={vm.identity.name}
            canonicalPath={vm.identity.canonicalPath}
            currentPrice={vm.pricing.mainPriceKc}
            validTo={vm.validity.validTo}
            todayYmd={todayYmd}
            priceInsight={priceInsight}
            priceHistorySnapshots={priceHistorySnapshots}
            alternatives={alternatives}
          />
        ) : null}

        <p className={styles.notice}>
          Ceny a dostupnost se mohou lišit podle prodejny. Podrobnosti ověřte v nabídce obchodu.
        </p>
      </main>
    </div>
  );
}
