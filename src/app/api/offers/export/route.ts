import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { formatSupabaseError } from "@/lib/formatSupabaseError";
import {
  parseHomeBrandTypeFilter,
} from "@/lib/fetchOffersVisible";
import { fetchOffersForUserFeed } from "@/lib/fetchOffersUserFeed";
import { loadHomeOffersFeed } from "@/lib/loadHomeOffersFeed";
import {
  mapFeedSortToHomeOffersSort,
  parseFeedSort,
  rowLimitForFeedSort,
} from "@/lib/feedSort";
import { sortOffersForFeedMode } from "@/lib/sortOffersForFeed";
import { offersToCsv } from "@/lib/offersCsv";

const DISPLAY_LIMIT = 200;

/**
 * GET /api/offers/export?search=&store_id=&category=&sort=&brand_type=
 * Stejné filtry jako feed; `sort` jako na /hledani (výchozí u neprázdného search = největší rozdíl).
 */
export async function GET(request: Request) {
  const guard = await requireAdminApi("/admin");
  if (!guard.ok) return guard.response;
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? "";
  const storeId = searchParams.get("store_id") ?? "";
  const category = searchParams.get("category") ?? "";
  const sortRaw = searchParams.get("sort") ?? undefined;
  const brandType = parseHomeBrandTypeFilter(
    searchParams.get("brand_type") ?? undefined,
  );

  const hasSearchQuery = Boolean(search.trim());
  const feedSort = parseFeedSort(sortRaw, {
    page: hasSearchQuery ? "hledani" : "home",
    hasSearchQuery,
  });

  try {
    if (!storeId && !category && brandType === "") {
      const { offers, errorMessage } = await loadHomeOffersFeed(
        search,
        feedSort,
      );
      if (errorMessage) {
        return NextResponse.json({ error: errorMessage }, { status: 500 });
      }
      const csv = offersToCsv(offers as unknown as Record<string, unknown>[]);
      const stamp = new Date().toISOString().slice(0, 10);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="setrik-nabidky-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const sqlSort = mapFeedSortToHomeOffersSort(feedSort);
    const rowLimit = rowLimitForFeedSort(feedSort);
    const { offers } = await fetchOffersForUserFeed(
      search || undefined,
      storeId || undefined,
      category || undefined,
      sqlSort,
      brandType,
      rowLimit,
    );
    let out = sortOffersForFeedMode(offers, feedSort);
    if (feedSort === "savings_desc") {
      out = out.slice(0, DISPLAY_LIMIT);
    }
    const csv = offersToCsv(out as unknown as Record<string, unknown>[]);
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="setrik-nabidky-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: formatSupabaseError(e) },
      { status: 500 },
    );
  }
}
