import { NextResponse } from "next/server";
import { enforcePublicCatalogBudget } from "@/lib/publicCatalogBudget";
import type { AkceOffersApiResponse } from "@/lib/akceOffersLive";
import {
  buildAkceProductCards,
  parseAkceFilters,
} from "@/lib/akceOffersPage";
import { loadDemoAkceOffersPage } from "@/lib/akceLeafletOnly";
import { PUBLIC_AKCE_API_MAX_OFFERS, PUBLIC_AKCE_API_MAX_PAGE, toPublicOffers } from "@/lib/publicOfferApi";

export const dynamic = "force-dynamic";

/**
 * Request-time `/akce` catalog. The HTML route stays force-static so the cold
 * document is served from Cloudflare Static Assets; filters and live refresh
 * use this Worker endpoint instead of SSR-ing ~1000 offers into the page.
 */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filters = parseAkceFilters(params);
  if (filters.page > PUBLIC_AKCE_API_MAX_PAGE) {
    return NextResponse.json(
      { error: "Příliš hluboké stránkování katalogu.", result: null, productCardsByOfferId: {}, unavailable: true },
      { status: 416, headers: { "Cache-Control": "no-store" } },
    );
  }

  const limited = await enforcePublicCatalogBudget(request, "discovery");
  if (limited) return limited;

  try {
    let partial = false;
    const result = await loadDemoAkceOffersPage(filters, undefined, () => { partial = true; });
    const productCardsByOfferId = buildAkceProductCards(result);
    const publicResult = {
      ...result,
      offers: toPublicOffers(result.offers, PUBLIC_AKCE_API_MAX_OFFERS),
    };
    const body: AkceOffersApiResponse = {
      result: publicResult,
      productCardsByOfferId,
      unavailable: false,
    };
    const cacheControl = partial ? "no-store" :
      result.offers.length === 0
        ? "public, max-age=0, s-maxage=10"
        : "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
    return NextResponse.json(body, {
      headers: { "Cache-Control": cacheControl },
    });
  } catch {
    const body: AkceOffersApiResponse = {
      result: null,
      productCardsByOfferId: {},
      unavailable: true,
    };
    return NextResponse.json(body, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
