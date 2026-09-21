import { NextResponse } from "next/server";
import { enforcePublicCatalogBudget } from "@/lib/publicCatalogBudget";
import { fetchOffersForUserFeedWithAbortSignal } from "@/lib/fetchOffersUserFeed";
import { mapOfferToDetailContextCard } from "@/lib/offerDetailContext";
import { withTimeout } from "@/lib/loadHomeOffersFeed";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { parseShoppingAssistantLiveQuery } from "@/lib/shoppingAssistant";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

export const dynamic = "force-dynamic";

const QUERY_LIMIT = 80;
const RESULT_LIMIT = 5;
const LOAD_TIMEOUT_MS = 6_000;

export async function GET(request: Request) {
  const input = new URL(request.url).searchParams.get("q")?.trim().slice(0, 160) ?? "";
  const intent = parseShoppingAssistantLiveQuery(input);

  if (!intent) {
    return NextResponse.json(
      { ok: false, reason: "not_live_query", offers: [] },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const limited = await enforcePublicCatalogBudget(request, "discovery");
  if (limited) return limited;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, reason: "database_unavailable", offers: [] },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const bundle = await withTimeout(
      (signal) =>
        fetchOffersForUserFeedWithAbortSignal(
          signal,
          intent.search,
          undefined,
          undefined,
          "price_asc",
          undefined,
          QUERY_LIMIT,
          undefined,
          true,
        ),
      LOAD_TIMEOUT_MS,
      "shopping-assistant-offers",
    );

    const todayYmd = todayYmdInPrague();
    const cards = bundle.offers
      .map((offer) => mapOfferToDetailContextCard(offer, todayYmd))
      .filter((card): card is NonNullable<typeof card> => card != null)
      .filter((card) => intent.maxPrice == null || card.mainPriceKc <= intent.maxPrice)
      .sort((a, b) => {
        if (intent.sort === "unit_price") {
          return (
            (a.unitPriceKc ?? Number.POSITIVE_INFINITY) -
              (b.unitPriceKc ?? Number.POSITIVE_INFINITY) ||
            a.mainPriceKc - b.mainPriceKc
          );
        }
        return a.mainPriceKc - b.mainPriceKc;
      })
      .slice(0, RESULT_LIMIT)
      .map((card) => ({
        id: card.offerId,
        name: card.name,
        packaging: card.packaging,
        store: card.storeName,
        priceKc: card.mainPriceKc,
        unitPriceKc: card.unitPriceKc,
        unitLabel: card.unitLabel,
        savingsKc: card.savingsKc,
        savingsPercent: card.savingsPercent,
        path: card.canonicalPath,
      }));

    return NextResponse.json(
      {
        ok: true,
        query: intent.search,
        maxPrice: intent.maxPrice,
        dataAsOfYmd: bundle.dataAsOfYmd,
        offers: cards,
      },
      {
        headers: {
          "Cache-Control": cards.length
            ? "public, max-age=0, s-maxage=30, stale-while-revalidate=120"
            : "public, max-age=0, s-maxage=10",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { ok: false, reason: "database_unavailable", offers: [] },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
