import { NextResponse } from "next/server";
import { loadHomeOffersFeed } from "@/lib/loadHomeOffersFeed";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import { offerCardMapKey } from "@/lib/offerId";
import type { ProductCardData } from "@/components/prehled/types";
import type { HomeOffersApiResponse } from "@/lib/homeOffersLive";

export const dynamic = "force-dynamic";

/**
 * Request-time homepage feed. The `/` route stays force-static for Cloudflare
 * Static Assets; this endpoint runs on the Worker so visitors still get live
 * offers when the database is reachable after a baked empty prerender.
 */
export async function GET() {
  const { offers, unavailable, errorMessage } = await loadHomeOffersFeed(
    "",
    "date_desc",
    "home",
  );
  const statusDateYmd = new Date().toISOString().slice(0, 10);
  const productCardsByOfferId: Record<string, ProductCardData> = {};
  for (let i = 0; i < offers.length; i++) {
    const offer = offers[i]!;
    productCardsByOfferId[offerCardMapKey(offer)] = mapOfferRowToProductCard(
      offer,
      i,
      statusDateYmd,
    );
  }

  const body: HomeOffersApiResponse = {
    offers,
    unavailable: unavailable || Boolean(errorMessage),
    statusDateYmd,
    productCardsByOfferId,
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
