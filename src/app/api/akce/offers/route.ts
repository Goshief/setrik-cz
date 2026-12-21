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

  // Only the unfiltered public response is shared. Middleware and budgets run on every hit.
  const url = new URL(request.url);
  if (!url.search) {
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const { readDefaultCatalog } = await import("@/lib/akceSnapshot");
      const snapshot = await readDefaultCatalog(getCloudflareContext().env as Parameters<typeof readDefaultCatalog>[0]);
      if (snapshot) return new NextResponse(snapshot.body, { headers: snapshot.headers });
    } catch { /* Missing binding or storage outage: use the existing read path. */ }
  }
  const edge = !url.search && typeof caches !== "undefined"
    ? (caches as unknown as { default?: Cache }).default : undefined;
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
  const key = new URL("/api/akce/offers?__full_v1=" + day, url.origin).href;
  if (edge) {
    const hit = await edge.match(key).catch(() => undefined);
    if (hit && hit.headers.get("X-Akce-Source") === "full") {
      return new NextResponse(hit.body, { headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" } });
    }
  }

  try {
    const { partial, ...result } = await loadDemoAkceOffersPage(filters);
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
    const response = NextResponse.json(body, {
      headers: { "Cache-Control": cacheControl, ...(partial ? { "X-Akce-Partial": "1" } : {}) },
    });
    if (edge && !partial && result.total > 0) {
      const copy = NextResponse.json(body, {
        headers: { "Cache-Control": "public, max-age=60", "X-Akce-Source": "full" },
      });
      await edge.put(key, copy).catch(() => undefined);
    }
    return response;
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
