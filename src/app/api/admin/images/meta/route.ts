import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { buildOfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import {
  fetchAdminImageOffersRows,
  pipeOffersForAdminImageUi,
} from "@/lib/adminImageOffersPipeline";
import { classifyAdminOfferImageStatus } from "@/lib/classifyAdminOfferImageStatus";
import {
  loadOfferImageOverridesForOffers,
  resolveOfferImageOverride,
} from "@/lib/offerImageOverrides";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/images/meta", request);
  if (!guard.ok) return guard.response;

  try {
    const { data: dimRows, error: dimErr } = await guard.supabase
      .from("offers_visible")
      .select("store_id, category")
      .eq("is_active_today", true)
      .limit(4000);

    if (dimErr) {
      return NextResponse.json({ error: dimErr.message }, { status: 500 });
    }

    const storeIds = new Set<string>();
    const categories = new Set<string>();
    for (const row of dimRows ?? []) {
      const r = row as { store_id?: unknown; category?: unknown };
      if (r.store_id != null && String(r.store_id).trim()) storeIds.add(String(r.store_id));
      if (typeof r.category === "string" && r.category.trim()) categories.add(r.category.trim());
    }

    const stores = [...storeIds]
      .map((id) => ({
        id,
        label: formatStoreDisplayName(id),
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "cs"));

    const categoryList = [...categories].sort((a, b) => a.localeCompare(b, "cs"));

    const rawOffers = await fetchAdminImageOffersRows({
      supabase: guard.supabase,
      limit: 450,
      q: "",
      storeId: "",
      category: "",
    });
    const piped = await pipeOffersForAdminImageUi(rawOffers);
    const overrides = await loadOfferImageOverridesForOffers(piped);

    let missing = 0;
    let suspicious = 0;
    let homepageWithoutImage = 0;

    for (const offer of piped) {
      const applied = resolveOfferImageOverride(offer, overrides);
      const status = classifyAdminOfferImageStatus(offer, applied);
      if (status === "missing") missing += 1;
      if (status === "suspicious") suspicious += 1;

      const model = buildOfferPresentationModel(offer);
      if (
        offer.editorial_featured &&
        (model.hideImage || !model.imageUrl)
      ) {
        homepageWithoutImage += 1;
      }
    }

    const { count: manualOverrideTotal, error: coErr } = await guard.supabase
      .from("offer_image_overrides")
      .select("id", { count: "exact", head: true });

    if (coErr) {
      return NextResponse.json({ error: coErr.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        stores,
        categories: categoryList,
        counts: {
          missingApprox: missing,
          suspiciousApprox: suspicious,
          homepageWithoutImageApprox: homepageWithoutImage,
          manualOverrideRows: manualOverrideTotal ?? 0,
          scannedOffers: piped.length,
        },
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
