import { NextResponse } from "next/server";
import type { AkceOffersApiResponse } from "@/lib/akceOffersLive";
import {
  buildAkceProductCards,
  parseAkceFilters,
} from "@/lib/akceOffersPage";
import { loadLeafletAkceOffersPage } from "@/lib/akceLeafletOnly";

export const dynamic = "force-dynamic";

/**
 * Request-time `/akce` catalog. The HTML route stays force-static so the cold
 * document is served from Cloudflare Static Assets; filters and live refresh
 * use this Worker endpoint instead of SSR-ing ~1000 offers into the page.
 */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filters = parseAkceFilters(params);

  try {
    const result = await loadLeafletAkceOffersPage(filters);
    const body: AkceOffersApiResponse = {
      result,
      productCardsByOfferId: buildAkceProductCards(result),
      unavailable: false,
    };
    const cacheControl =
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
      headers: { "Cache-Control": "public, max-age=0, s-maxage=10" },
    });
  }
}
