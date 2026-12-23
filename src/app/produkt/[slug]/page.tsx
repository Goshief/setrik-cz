import { cache } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { loadOfferDetailById, type OfferDetailLoadResult } from "@/lib/loadOfferDetail";
import {
  buildOfferSlug,
  buildProductSlug,
  offerDetailPath,
  parseOfferIdFromSlugParam,
  productDetailPath,
} from "@/lib/offerSlug";
import {
  buildOfferDetailContext,
  mapOfferToDetailContextCard,
} from "@/lib/offerDetailContext";
import { fetchSameProductOffersForDetail } from "@/lib/fetchSameProductOffersForDetail";
import { fetchProductAlternatives } from "@/lib/fetchProductAlternatives";
import {
  fetchOfferPriceHistoryBatch,
  mergePriceHistorySnapshots,
} from "@/lib/offerPriceHistory";
import { fetchCanonicalProductPriceHistoryByOfferId } from "@/lib/canonicalProductPriceHistory";
import { buildOfferPriceInsight } from "@/lib/offerPriceInsight";
import { loadActiveStoreBranches } from "@/lib/storeDirectory";
import { fetchPrimaryProductImageForOffer } from "@/lib/productImages";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { ProductDetailView } from "./ProductDetailView";

type PageProps = { params: Promise<{ slug: string }> };

const loadCached = cache((offerId: string, todayYmd: string) =>
  loadOfferDetailById(offerId, todayYmd),
);

function reportAndThrow(
  result: Extract<OfferDetailLoadResult, { kind: "error" }>,
): never {
  console.error("[product-detail] load failed", {
    offerId: result.offerId,
    code: result.error.code,
    message: result.error.message,
  });
  throw new Error(`PRODUCT_DETAIL_LOAD_FAILED:${result.error.code}`);
}

const loadProductIdentity = cache(async (slug: string) => {
  const offerId = parseOfferIdFromSlugParam(slug);
  if (!offerId) notFound();
  const todayYmd = todayYmdInPrague();
  const result = await loadCached(offerId, todayYmd);
  if (result.kind === "error") reportAndThrow(result);
  if (result.kind !== "found") notFound();

  const viewModel = result.viewModel;
  const canonicalSlug = buildProductSlug(viewModel.shopping.offer);
  if (slug !== canonicalSlug) permanentRedirect(productDetailPath(canonicalSlug));

  return { offerId, todayYmd, viewModel, canonicalSlug };
});

const loadCanonicalImage = cache((offerId: string) =>
  fetchPrimaryProductImageForOffer(offerId).catch(() => null),
);

async function loadProduct(slug: string) {
  const { offerId, todayYmd, viewModel, canonicalSlug } = await loadProductIdentity(slug);

  const [candidates, alternatives, allBranches, canonicalImage] = await Promise.all([
    fetchSameProductOffersForDetail(viewModel.shopping.offer, todayYmd),
    fetchProductAlternatives(viewModel.shopping.offer, todayYmd),
    loadActiveStoreBranches().catch(() => []),
    loadCanonicalImage(offerId),
  ]);
  const context = buildOfferDetailContext(
    viewModel.shopping.offer,
    candidates,
    todayYmd,
  );
  const current = mapOfferToDetailContextCard(
    viewModel.shopping.offer,
    todayYmd,
  );
  const offers = [current, ...context.comparableOffers]
    .filter((item): item is NonNullable<typeof item> => item != null)
    .sort(
      (a, b) =>
        (a.unitPriceKc ?? Number.POSITIVE_INFINITY) -
          (b.unitPriceKc ?? Number.POSITIVE_INFINITY) ||
        a.mainPriceKc - b.mainPriceKc ||
        a.storeName.localeCompare(b.storeName, "cs"),
    );

  // Prefer the canonical product_id already persisted on price snapshots. That
  // lets history cross retailers while keeping exact product identity. Legacy
  // rows without canonical linkage use the conservative family/store fallback.
  const canonicalHistory = await fetchCanonicalProductPriceHistoryByOfferId(
    offerId,
  ).catch(() => null);
  let priceHistorySnapshots = canonicalHistory;
  if (priceHistorySnapshots == null) {
    const historyViews = await fetchOfferPriceHistoryBatch([
      viewModel.shopping.offer,
      ...candidates,
    ]).catch(() => new Map());
    priceHistorySnapshots = mergePriceHistorySnapshots(historyViews.values());
  }

  const priceInsight = buildOfferPriceInsight(
    priceHistorySnapshots,
    offers[0]?.mainPriceKc ?? null,
  );

  const retailerIds = new Set(offers.map((offer) => offer.storeId));
  const branches = allBranches.filter((branch) =>
    retailerIds.has(String(branch.retailer_id)),
  );

  return {
    viewModel,
    offers,
    alternatives,
    branches,
    canonicalSlug,
    canonicalImage,
    priceInsight,
    priceHistorySnapshots,
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { viewModel: vm, canonicalSlug, offerId } = await loadProductIdentity(slug);
  const canonicalImage = await loadCanonicalImage(offerId);
  const productName = `${vm.identity.name}${vm.identity.packaging ? ` ${vm.identity.packaging}` : ""}`;
  const canonical = productDetailPath(canonicalSlug);
  return {
    title: `${productName} – ceny v obchodech`,
    description: `Porovnejte dostupné letákové ceny produktu ${productName} v obchodech. Prohlédněte si nabídky a historii cen, pokud je k dispozici.`,
    alternates: { canonical },
    openGraph: {
      type: "website",
      locale: "cs_CZ",
      url: canonical,
      title: `${productName} – ceny v obchodech`,
      description: `Porovnejte dostupné letákové ceny produktu ${productName} v obchodech. Prohlédněte si nabídky a historii cen, pokud je k dispozici.`,
      images: canonicalImage ? [{ url: canonicalImage.imageUrl }] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const {
    viewModel,
    offers,
    alternatives,
    branches,
    canonicalImage,
    priceInsight,
    priceHistorySnapshots,
  } = await loadProduct(slug);
  return (
    <ProductDetailView
      viewModel={viewModel}
      offers={offers}
      alternatives={alternatives}
      branches={branches}
      canonicalImage={canonicalImage}
      priceInsight={priceInsight}
      priceHistorySnapshots={priceHistorySnapshots}
      concreteOfferPath={offerDetailPath(buildOfferSlug(viewModel.shopping.offer))}
    />
  );
}
