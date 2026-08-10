import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { OFFERS_VISIBLE_COLUMN_LIST } from "@/lib/fetchOffersVisible";
import { applyOfferAdminOverride, loadOfferAdminOverride } from "@/lib/offerAdminOverrides";
import { applyOfferImageOverrides, inferOfferProductTypeKey } from "@/lib/offerImageOverrides";
import { applyOfferEditorial } from "@/lib/offerEditorial";
import { buildOfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import { contextFromOffer, loadProductImageCandidates } from "@/lib/productImageGallery";
import type { OfferRow } from "@/lib/offerDisplay";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/image-picker", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const offerId = url.searchParams.get("offerId")?.trim();
  if (!offerId) {
    return NextResponse.json({ error: "offerId is required" }, { status: 400 });
  }

  const { data, error } = await guard.supabase
    .from("offers_visible")
    .select(OFFERS_VISIBLE_COLUMN_LIST.join(", "))
    .eq("id", offerId)
    .limit(1)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Offer not found" }, { status: 404 });

  const [editorialOffer] = await applyOfferEditorial([data as unknown as OfferRow], {
    includeUnpublished: true,
  });
  if (!editorialOffer) return NextResponse.json({ error: "Offer not found" }, { status: 404 });

  const override = await loadOfferAdminOverride(offerId);
  const afterAdmin = applyOfferAdminOverride(editorialOffer, override);
  const [offer] = await applyOfferImageOverrides([afterAdmin]);
  const model = buildOfferPresentationModel(offer);
  const context = contextFromOffer(offer);
  const suggestQ = url.searchParams.get("q")?.trim() ?? "";
  const autoBoost = [
    model.title,
    offer.editorial_entity_key,
    offer.category,
    offer.subcategory,
    offer.editorial_matching_key,
  ]
    .filter(Boolean)
    .join(" ");
  const items = await loadProductImageCandidates(guard.supabase, context, {
    includeAll: true,
    limit: 120,
    searchBoost: suggestQ || autoBoost,
  });

  return NextResponse.json({
    offer: {
      offerId,
      title: model.title,
      entityKey: model.entityKey,
      productTypeKey: inferOfferProductTypeKey(offer),
      matchingKey: offer.editorial_matching_key ?? null,
      currentImageUrl: model.imageUrl,
      hideImage: model.hideImage,
      altText: model.altText,
    },
    items,
  }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
