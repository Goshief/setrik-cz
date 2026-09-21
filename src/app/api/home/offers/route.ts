import { NextResponse } from "next/server";
import { enforcePublicCatalogBudget } from "@/lib/publicCatalogBudget";
import { resolveContentEntriesWithStatus } from "@/lib/content";
import { CMS_HOME_BLOCKS_KEY, parseHomeBlocks } from "@/lib/cmsHomepageBlocks";
import { evaluateSponsoredPlacement, isSponsoredPlacementOnHomepage } from "@/lib/sponsoredPlacements";
import { fetchActiveHomepageSponsoredCampaigns, resolveCampaignForOffer } from "@/lib/homepage/sponsored/sponsoredEligibility";
import { getDatedRecoveryHomeOffers, OFFERS_SNAPSHOT_AS_OF } from "@/lib/offersDatedRecovery";
import { loadHomeOffersFeed } from "@/lib/loadHomeOffersFeed";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import { offerCardMapKey } from "@/lib/offerId";
import type { ProductCardData } from "@/components/prehled/types";
import type { HomeOffersApiResponse } from "@/lib/homeOffersLive";
import { PUBLIC_HOME_API_MAX_OFFERS, toPublicOffers } from "@/lib/publicOfferApi";

export const dynamic = "force-dynamic";

/**
 * Request-time homepage feed. The `/` route stays force-static for Cloudflare
 * Static Assets; this endpoint runs on the Worker so visitors still get live
 * offers when the database is reachable after a baked empty prerender.
 */
export async function GET(request: Request = new Request("https://setrik.cz/api/home/offers")) {
  const limited = await enforcePublicCatalogBudget(request, "home");
  if (limited) return limited;
  const feed = await loadHomeOffersFeed(
    "",
    "date_desc",
    "home",
  );
  const statusDateYmd = new Date().toISOString().slice(0, 10);
  const recoveryOffers = feed.unavailable || feed.errorMessage ? getDatedRecoveryHomeOffers(statusDateYmd) : [];
  const snapshotAsOf = recoveryOffers.length > 0 ? OFFERS_SNAPSHOT_AS_OF : undefined;
  // Sponsorship is opt-in in CMS and never inferred from the recovery snapshot.
  let sponsoredEnabled = false;
  try {
    const homeContent = await resolveContentEntriesWithStatus([CMS_HOME_BLOCKS_KEY]);
    sponsoredEnabled = !homeContent.unavailable && parseHomeBlocks(
      homeContent.entries[CMS_HOME_BLOCKS_KEY]?.value,
    ).doc.blocks.some((block) => block.type === "sponsored" && block.enabled);
  } catch {
    sponsoredEnabled = false;
  }
  const activeCampaigns = sponsoredEnabled && !snapshotAsOf
    ? await fetchActiveHomepageSponsoredCampaigns()
    : [];
  const sourceOffers = (snapshotAsOf ? recoveryOffers : feed.offers)
    .slice(0, PUBLIC_HOME_API_MAX_OFFERS)
    .map((offer) => {
      const sponsored = evaluateSponsoredPlacement({
        sponsored: offer.editorial_sponsored,
        sponsored_priority: offer.editorial_sponsored_priority,
        sponsored_placement: offer.editorial_sponsored_placement,
        sponsored_starts_at: offer.editorial_sponsored_starts_at,
        sponsored_ends_at: offer.editorial_sponsored_ends_at,
        sponsored_store_id: offer.editorial_sponsored_store_id,
      }, { storeId: offer.store_id });
      return { ...offer, homepage_sponsored: sponsoredEnabled && !snapshotAsOf && (isSponsoredPlacementOnHomepage(sponsored) || resolveCampaignForOffer(offer, activeCampaigns) !== null) };
    });
  const offers = toPublicOffers(sourceOffers, PUBLIC_HOME_API_MAX_OFFERS);
  const unavailable = !snapshotAsOf && (feed.unavailable || Boolean(feed.errorMessage));
  const productCardsByOfferId: Record<string, ProductCardData> = {};
  for (let i = 0; i < offers.length; i++) {
    const offer = sourceOffers[i]!;
    productCardsByOfferId[offerCardMapKey(offer)] = mapOfferRowToProductCard(
      offer,
      i,
      statusDateYmd,
    );
  }

  const body: HomeOffersApiResponse = {
    offers,
    unavailable,
    snapshotAsOf,
    statusDateYmd,
    productCardsByOfferId,
    sponsoredEnabled,
  };

  const cacheControl =
    body.unavailable || body.offers.length === 0
      ? "public, max-age=0, s-maxage=10"
      : "public, max-age=0, s-maxage=60, stale-while-revalidate=300";

  return NextResponse.json(body, {
    status: body.unavailable ? 503 : 200,
    headers: { "Cache-Control": cacheControl },
  });
}
