import { NextResponse } from "next/server";
import { enforcePublicCatalogBudget } from "@/lib/publicCatalogBudget";
import { sanitizeOfferSearchInput } from "@/lib/offerSearch";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { filterPublicOffers } from "@/lib/offerInternalTestFilter";
import {
  buildSearchSuggestions,
  SEARCH_SUGGESTION_MIN_CHARS,
  SEARCH_SUGGESTION_QUERY_LIMIT,
  SEARCH_SUGGESTION_SELECT,
} from "@/lib/searchSuggestions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const rawQuery = new URL(request.url).searchParams.get("q") ?? "";
  const query = sanitizeOfferSearchInput(rawQuery);
  if (query.length < SEARCH_SUGGESTION_MIN_CHARS) {
    return NextResponse.json({ suggestions: [] });
  }

  const limited = await enforcePublicCatalogBudget(request, "discovery");
  if (limited) return limited;

  const pattern = `%${query}%`;
  const quoted = `"${pattern.replace(/"/g, '""')}"`;

  try {
    const { data, error } = await getSupabaseAdmin()
      .from("offers_visible")
      .select(SEARCH_SUGGESTION_SELECT)
      .or(
        `extracted_name.ilike.${quoted},normalized_name.ilike.${quoted},brand.ilike.${quoted},brand_canonical.ilike.${quoted}`,
      )
      .limit(SEARCH_SUGGESTION_QUERY_LIMIT);

    if (error) throw error;
    const publicRows = filterPublicOffers(
      (data ?? []) as unknown as Record<string, unknown>[],
    );
    return NextResponse.json({
      suggestions: buildSearchSuggestions(publicRows),
    });
  } catch {
    return NextResponse.json({ suggestions: [] }, { status: 503 });
  }
}
