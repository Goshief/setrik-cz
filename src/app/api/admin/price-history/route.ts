import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { fetchOfferPriceHistoryAuditByOfferId } from "@/lib/offerPriceHistory";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/price-history", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const offerId = url.searchParams.get("offerId")?.trim() ?? "";
  if (!offerId) {
    return NextResponse.json(
      { error: "Missing offerId" },
      { status: 400 },
    );
  }

  try {
    const history = await fetchOfferPriceHistoryAuditByOfferId(offerId);
    if (!history) {
      return NextResponse.json(
        { error: "Price history not found" },
        { status: 404 },
      );
    }
    return NextResponse.json(history);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "price history lookup failed";
    console.error("[/api/admin/price-history] failed:", message);
    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}
