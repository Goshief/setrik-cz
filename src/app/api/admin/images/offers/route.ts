import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { buildOfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import {
  fetchAdminImageOffersRows,
  pipeOffersForAdminImageUi,
} from "@/lib/adminImageOffersPipeline";
import type { AdminOfferImageStatus } from "@/lib/classifyAdminOfferImageStatus";
import { classifyAdminOfferImageStatus } from "@/lib/classifyAdminOfferImageStatus";
import {
  inferOfferProductTypeKey,
  loadOfferImageOverridesForOffers,
  resolveOfferImageOverride,
} from "@/lib/offerImageOverrides";

type FilterMode = "missing" | "suspicious" | "homepage" | "manual" | "all";

function parseFilter(raw: string | null): FilterMode {
  const n = (raw ?? "all").trim().toLowerCase();
  if (
    n === "missing" ||
    n === "suspicious" ||
    n === "homepage" ||
    n === "manual" ||
    n === "all"
  ) {
    return n;
  }
  return "all";
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/images/offers", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";
  const category = url.searchParams.get("category")?.trim() ?? "";
  const filter = parseFilter(url.searchParams.get("filter"));

  try {
    const rawOffers = await fetchAdminImageOffersRows({
      supabase: guard.supabase,
      limit: 520,
      q,
      storeId,
      category,
    });
    const piped = await pipeOffersForAdminImageUi(rawOffers);
    const overrides = await loadOfferImageOverridesForOffers(piped);

    const items: Array<{
      offerId: string;
      title: string;
      store: string;
      storeId: string;
      entityKey: string | null;
      productTypeKey: string | null;
      category: string | null;
      subcategory: string | null;
      imageUrl: string | null;
      status: AdminOfferImageStatus;
      featured: boolean;
    }> = [];

    for (const offer of piped) {
      const applied = resolveOfferImageOverride(offer, overrides);
      const status = classifyAdminOfferImageStatus(offer, applied);
      const model = buildOfferPresentationModel(offer);

      if (filter === "missing" && status !== "missing") continue;
      if (filter === "suspicious" && status !== "suspicious") continue;
      if (filter === "manual" && status !== "manual") continue;
      if (filter === "homepage" && !offer.editorial_featured) continue;

      items.push({
        offerId: String(offer.id),
        title: model.title,
        store: model.store,
        storeId: offer.store_id != null ? String(offer.store_id) : "",
        entityKey: model.entityKey,
        productTypeKey: inferOfferProductTypeKey(offer),
        category: offer.category ?? null,
        subcategory: offer.subcategory ?? null,
        imageUrl: model.hideImage ? null : model.imageUrl,
        status,
        featured: Boolean(offer.editorial_featured),
      });
    }

    return NextResponse.json(
      {
        items: items.slice(0, 160),
        scannedFromDb: rawOffers.length,
        returned: Math.min(items.length, 160),
        filter,
      },
      {
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
