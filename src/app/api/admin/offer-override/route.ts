import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { requireAdminCapability } from "@/lib/requireAdminCapability";
import { loadOfferAdminOverrideDetail } from "@/lib/offerAdminOverrideDetail";
import { upsertOfferAdminOverride } from "@/lib/offerAdminOverrides";
import { upsertProductEditorialOverride } from "@/lib/offerEditorial";

function parsePrice(value: unknown): number | null {
  if (value == null || value === "") return null;
  const normalized = String(value).trim().replace(/\s/g, "").replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function cleanText(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text ? text : null;
}

function parseNumber(value: unknown): number | null {
  return parsePrice(value);
}

function parseBoolean(value: unknown): boolean {
  return typeof value === "boolean"
    ? value
    : String(value ?? "").toLowerCase() === "true";
}

function cleanArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? "").trim()).filter(Boolean);
  }
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function cleanJsonObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function featuredBoundaryFromOfferValidity(
  value: unknown,
  boundary: "start" | "end",
): string | null {
  const raw = cleanText(value);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const instant = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(instant.getTime())) return raw;
  if (boundary === "end") instant.setUTCDate(instant.getUTCDate() + 1);
  return instant.toISOString();
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/offer-override", request);
  if (!guard.ok) return guard.response;

  const offerId = new URL(request.url).searchParams.get("offerId")?.trim();
  if (!offerId) {
    return NextResponse.json({ error: "offerId is required" }, { status: 400 });
  }

  const detail = await loadOfferAdminOverrideDetail(offerId);
  if (!detail) {
    return NextResponse.json({ error: "Offer not found" }, { status: 404 });
  }

  return NextResponse.json(detail, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminCapability("/api/admin/offer-override", request, "offers.write");
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as
    | {
        offerId?: unknown;
        title?: unknown;
        price?: unknown;
        badge?: unknown;
        featured?: unknown;
        storeLabel?: unknown;
        originalPrice?: unknown;
        loyaltyPrice?: unknown;
        cardHint?: unknown;
        category?: unknown;
        subcategory?: unknown;
        hasLoyaltyCardPrice?: unknown;
        unitPriceValue?: unknown;
        unitPriceUnit?: unknown;
        packQuantity?: unknown;
        packUnit?: unknown;
        packUnitQuantity?: unknown;
        validFrom?: unknown;
        validTo?: unknown;
        seoTitle?: unknown;
        seoDescription?: unknown;
        seoKeywords?: unknown;
        searchKeywords?: unknown;
        matchingKeyOverride?: unknown;
        matchingExplanation?: unknown;
        pricePrimaryLabel?: unknown;
        priceWithCardLabel?: unknown;
        priceAfterSaleLabel?: unknown;
        priceWithoutCardLabel?: unknown;
        imagePlaceholderLabel?: unknown;
        validUntilShortTemplate?: unknown;
        validityUntilTemplate?: unknown;
        validityFromTemplate?: unknown;
        validityRangeTemplate?: unknown;
        manualRank?: unknown;
        sectionKey?: unknown;
        cardSize?: unknown;
        featuredPriority?: unknown;
        featuredSlotType?: unknown;
        featuredPlacement?: unknown;
        featuredStoreId?: unknown;
        featuredCategory?: unknown;
        featuredSubcategory?: unknown;
        featuredSegment?: unknown;
        featuredStartsAt?: unknown;
        featuredEndsAt?: unknown;
        highlightColor?: unknown;
        sponsored?: unknown;
        sponsoredPriority?: unknown;
        sponsoredPlacement?: unknown;
        sponsoredStoreId?: unknown;
        sponsoredStartsAt?: unknown;
        sponsoredEndsAt?: unknown;
        visible?: unknown;
        entityKey?: unknown;
        extraPayload?: unknown;
      }
    | null;

  const offerId = cleanText(body?.offerId);
  if (!offerId) {
    return NextResponse.json({ error: "offerId is required" }, { status: 400 });
  }

  /** Bez entityKey by se editorial vrstva neuložila — veřejný web by změnu neviděl. */
  const entityKey = cleanText(body?.entityKey) ?? `offer:${offerId}`;
  const nextTitle = cleanText(body?.title);
  const nextPrice = parsePrice(body?.price);
  const nextBadge = cleanText(body?.badge);
  const nextFeatured =
    typeof body?.featured === "boolean"
      ? body.featured
      : String(body?.featured ?? "").toLowerCase() === "true";

  /** Obrázky karet jdou výhradně přes `/api/admin/images/override` → `offer_image_overrides`. */
  const extraPayload = cleanJsonObject(body?.extraPayload);

  const { data: existingEditorial, error: existingErr } = await guard.supabase
    .from("product_editorial_overrides")
    .select("admin_override_payload")
    .eq("entity_key", entityKey)
    .maybeSingle();

  if (existingErr) {
    return NextResponse.json({ error: existingErr.message }, { status: 500 });
  }

  const prevAdmin = (existingEditorial?.admin_override_payload ?? {}) as Record<string, unknown>;

  /** Prázdná pole z formuláře nesmí mazat dříve uložené hodnoty (např. cenu → null). */
  const patch: Record<string, unknown> = {
    ...extraPayload,
    featured: nextFeatured,
    has_loyalty_card_price: parseBoolean(body?.hasLoyaltyCardPrice),
    sponsored: parseBoolean(body?.sponsored),
    hide_card: !parseBoolean(body?.visible),
  };
  const optionalScalar: Array<[string, unknown]> = [
    ["title", nextTitle],
    ["store_label", cleanText(body?.storeLabel)],
    ["current_price", nextPrice],
    ["price", nextPrice],
    ["original_price", parseNumber(body?.originalPrice)],
    ["loyalty_price", parseNumber(body?.loyaltyPrice)],
    ["promo_badge", nextBadge],
    ["card_hint", cleanText(body?.cardHint)],
    ["category", cleanText(body?.category)],
    ["subcategory", cleanText(body?.subcategory)],
    ["unit_price_value", parseNumber(body?.unitPriceValue)],
    ["unit_price_unit", cleanText(body?.unitPriceUnit)],
    ["pack_quantity", parseNumber(body?.packQuantity)],
    ["pack_unit", cleanText(body?.packUnit)],
    ["pack_unit_quantity", parseNumber(body?.packUnitQuantity)],
    ["valid_from", cleanText(body?.validFrom)],
    ["valid_to", cleanText(body?.validTo)],
    ["seo_title", cleanText(body?.seoTitle)],
    ["seo_description", cleanText(body?.seoDescription)],
    ["matching_key_override", cleanText(body?.matchingKeyOverride)],
    ["matching_explanation", cleanText(body?.matchingExplanation)],
    ["price_primary_label", cleanText(body?.pricePrimaryLabel)],
    ["price_with_card_label", cleanText(body?.priceWithCardLabel)],
    ["price_after_sale_label", cleanText(body?.priceAfterSaleLabel)],
    ["price_without_card_label", cleanText(body?.priceWithoutCardLabel)],
    ["image_placeholder_label", cleanText(body?.imagePlaceholderLabel)],
    ["valid_until_short_template", cleanText(body?.validUntilShortTemplate)],
    ["validity_until_template", cleanText(body?.validityUntilTemplate)],
    ["validity_from_template", cleanText(body?.validityFromTemplate)],
    ["validity_range_template", cleanText(body?.validityRangeTemplate)],
    ["manual_rank", parseNumber(body?.manualRank)],
    ["section_key", cleanText(body?.sectionKey)],
    ["card_size", cleanText(body?.cardSize)],
    ["featured_priority", parseNumber(body?.featuredPriority)],
    ["featured_slot_type", cleanText(body?.featuredSlotType)],
    ["featured_placement", cleanText(body?.featuredPlacement)],
    ["featured_store_id", cleanText(body?.featuredStoreId)],
    ["featured_category", cleanText(body?.featuredCategory)],
    ["featured_subcategory", cleanText(body?.featuredSubcategory)],
    ["featured_segment", cleanText(body?.featuredSegment)],
    ["featured_starts_at", cleanText(body?.featuredStartsAt)],
    ["featured_ends_at", cleanText(body?.featuredEndsAt)],
    ["highlight_color", cleanText(body?.highlightColor)],
    ["sponsored_priority", parseNumber(body?.sponsoredPriority)],
    ["sponsored_placement", cleanText(body?.sponsoredPlacement)],
    ["sponsored_store_id", cleanText(body?.sponsoredStoreId)],
    ["sponsored_starts_at", cleanText(body?.sponsoredStartsAt)],
    ["sponsored_ends_at", cleanText(body?.sponsoredEndsAt)],
  ];
  for (const [key, value] of optionalScalar) {
    if (value != null) patch[key] = value;
  }
  // Prázdné pole klíčových slov = vědomé vymazání; jinak ponechat předchozí.
  if (body?.seoKeywords !== undefined) patch.seo_keywords = cleanArray(body.seoKeywords);
  if (body?.searchKeywords !== undefined) patch.search_keywords = cleanArray(body.searchKeywords);

  const merged = { ...prevAdmin, ...patch };
  delete merged.image_url;
  delete merged.hide_image;
  delete merged.alt_text;

  // The simple editor exposes offer validity, not a separate campaign window.
  // The offer end date is inclusive; featured runtime uses an exclusive end.
  if (nextFeatured) {
    if (!cleanText(merged.featured_starts_at)) {
      const startsAt = featuredBoundaryFromOfferValidity(body?.validFrom, "start");
      if (startsAt) merged.featured_starts_at = startsAt;
    }
    if (!cleanText(merged.featured_ends_at)) {
      const endsAt = featuredBoundaryFromOfferValidity(body?.validTo, "end");
      if (endsAt) merged.featured_ends_at = endsAt;
    }
  }

  try {
    await upsertOfferAdminOverride({
      offerId,
      entityKey,
      imageUrl: null,
      title: nextTitle,
      price: nextPrice,
      badge: nextBadge,
      featured: nextFeatured,
    });

    await upsertProductEditorialOverride({
      entityKey,
      action: "override",
      payload: merged,
      adminLockAi: true,
      actorUserId: guard.user.id,
      actorEmail: guard.user.email ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ulozeni override selhalo.";
    console.error("[admin/offer-override] save failed", {
      offerId,
      entityKey,
      correlationId: guard.correlationId,
      error: message,
    });
    return NextResponse.json(
      { error: message, correlationId: guard.correlationId },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  revalidatePath("/");
  revalidatePath("/prehled");
  revalidatePath("/hledani");
  revalidatePath("/akce");
  revalidatePath("/admin");
  revalidatePath(`/admin/editor`);

  const detail = await loadOfferAdminOverrideDetail(offerId);
  return NextResponse.json({ ok: true, offer: detail }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
