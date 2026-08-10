import type { OfferRow } from "@/lib/offerDisplay";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { inferProductTypeImageKey } from "@/lib/product-types";

export type ImageOverrideScope = "offer" | "entity" | "product_type";

export type OfferImageOverrideRow = {
  id: string;
  offer_id: string | null;
  entity_key: string | null;
  product_type: string | null;
  image_url: string | null;
  image_alt: string | null;
  source: string | null;
  scope: ImageOverrideScope;
  hide_image: boolean;
  created_at: string;
  updated_at: string;
};

function isMissingOverrideTableError(error: { message?: string; code?: string }) {
  return (
    error.message?.includes("does not exist") ||
    error.message?.includes("schema cache") ||
    error.code === "42P01" ||
    error.code === "PGRST205"
  );
}

function cleanImageUrl(value: string | null | undefined): string | null {
  const t = String(value ?? "").trim();
  if (!t) return null;
  if (/placehold\.co\//i.test(t)) return null;
  if (!/^https?:\/\//i.test(t)) return null;
  return t;
}

export function inferOfferProductTypeKey(offer: OfferRow): string | null {
  const title =
    offer.editorial_title ?? offer.extracted_name ?? offer.normalized_name ?? "";
  const brand = offer.brand ?? "";
  const normalizedBlob = [
    offer.normalized_name,
    offer.editorial_entity_key,
    offer.product_family_key,
    offer.category,
    offer.subcategory,
  ]
    .filter(Boolean)
    .join(" ");
  const matchingKey = offer.editorial_matching_key ?? "";
  const key = inferProductTypeImageKey(title, brand, normalizedBlob, matchingKey);
  return key ? key.replace(/\.(png|jpg|jpeg|webp)$/i, "").toLowerCase() : null;
}

function pickLatest(rows: OfferImageOverrideRow[]): OfferImageOverrideRow | null {
  if (rows.length === 0) return null;
  return [...rows].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  )[0]!;
}

/** Batch-load overrides relevant for the given offers (three scoped queries). */
export async function loadOfferImageOverridesForOffers(
  offers: OfferRow[],
): Promise<OfferImageOverrideRow[]> {
  if (offers.length === 0) return [];

  const offerIds = [
    ...new Set(offers.map((o) => String(o.id)).filter(Boolean)),
  ] as string[];
  const entityKeys = [
    ...new Set(
      offers
        .map((o) => o.editorial_entity_key ?? o.product_family_key ?? null)
        .filter((v): v is string => Boolean(v && String(v).trim())),
    ),
  ];
  const productTypes = [
    ...new Set(
      offers.map((o) => inferOfferProductTypeKey(o)).filter((v): v is string => Boolean(v)),
    ),
  ];

  const admin = getSupabaseAdmin();
  const collected: OfferImageOverrideRow[] = [];

  const parseRows = (data: unknown): OfferImageOverrideRow[] =>
    (data ?? []) as OfferImageOverrideRow[];

  try {
    const numericOfferIds = [
      ...new Set(
        offerIds
          .map((id) => Number(id))
          .filter((n) => Number.isFinite(n) && Number.isSafeInteger(n)),
      ),
    ];
    if (numericOfferIds.length > 0) {
      const { data, error } = await admin
        .from("offer_image_overrides")
        .select(
          "id, offer_id, entity_key, product_type, image_url, image_alt, source, scope, hide_image, created_at, updated_at",
        )
        .eq("scope", "offer")
        .in("offer_id", numericOfferIds);
      if (error) throw error;
      collected.push(...parseRows(data));
    }

    if (entityKeys.length) {
      const { data, error } = await admin
        .from("offer_image_overrides")
        .select(
          "id, offer_id, entity_key, product_type, image_url, image_alt, source, scope, hide_image, created_at, updated_at",
        )
        .eq("scope", "entity")
        .in("entity_key", entityKeys);
      if (error) throw error;
      collected.push(...parseRows(data));
    }

    if (productTypes.length) {
      const { data, error } = await admin
        .from("offer_image_overrides")
        .select(
          "id, offer_id, entity_key, product_type, image_url, image_alt, source, scope, hide_image, created_at, updated_at",
        )
        .eq("scope", "product_type")
        .in("product_type", productTypes);
      if (error) throw error;
      collected.push(...parseRows(data));
    }
  } catch (e) {
    const err = e as { message?: string; code?: string };
    if (isMissingOverrideTableError(err)) {
      return [];
    }
    throw e;
  }

  return collected;
}

export function resolveOfferImageOverride(
  offer: OfferRow,
  rows: OfferImageOverrideRow[],
): OfferImageOverrideRow | null {
  const oid = String(offer.id);
  const ek =
    offer.editorial_entity_key ?? offer.product_family_key ?? null;
  const pt = inferOfferProductTypeKey(offer);

  const byOffer = rows.filter(
    (r) =>
      r.scope === "offer" &&
      r.offer_id != null &&
      String(r.offer_id) === oid,
  );
  const winOffer = pickLatest(byOffer);
  if (winOffer) return winOffer;

  const byEntity = ek
    ? rows.filter((r) => r.scope === "entity" && r.entity_key === ek)
    : [];
  const winEntity = pickLatest(byEntity);
  if (winEntity) return winEntity;

  const byPt = pt
    ? rows.filter((r) => r.scope === "product_type" && r.product_type === pt)
    : [];
  return pickLatest(byPt);
}

export function applyOfferImageOverride(
  offer: OfferRow,
  override: OfferImageOverrideRow | null | undefined,
): OfferRow {
  if (!override) return offer;

  const hide = override.hide_image === true;
  const url = hide ? null : cleanImageUrl(override.image_url);
  const alt = override.image_alt?.trim() || offer.editorial_alt_text;

  return {
    ...offer,
    editorial_hide_image: hide ? true : offer.editorial_hide_image,
    editorial_image_url: hide ? null : url ?? offer.editorial_image_url,
    editorial_alt_text: alt ?? offer.editorial_alt_text,
    editorial_source_metadata: {
      ...(offer.editorial_source_metadata ?? {}),
      image_url: {
        source: "override" as const,
        confidence: 1,
        updated_at: override.updated_at,
        pipeline_version: "offer_image_overrides_v1",
        value: hide ? null : url,
      },
    },
  };
}

export async function applyOfferImageOverrides(
  offers: OfferRow[],
): Promise<OfferRow[]> {
  if (offers.length === 0) return offers;
  try {
    const rows = await loadOfferImageOverridesForOffers(offers);
    if (rows.length === 0) return offers;
    return offers.map((offer) =>
      applyOfferImageOverride(offer, resolveOfferImageOverride(offer, rows)),
    );
  } catch (e) {
    if (isMissingOverrideTableError(e as { message?: string; code?: string })) {
      return offers;
    }
    throw e;
  }
}

export async function countOfferImageOverridesWithOfferScope(): Promise<number> {
  try {
    const { count, error } = await getSupabaseAdmin()
      .from("offer_image_overrides")
      .select("id", { count: "exact", head: true })
      .eq("scope", "offer")
      .not("offer_id", "is", null);
    if (error) throw error;
    return count ?? 0;
  } catch (e) {
    const err = e as { message?: string; code?: string };
    if (isMissingOverrideTableError(err)) return 0;
    throw e;
  }
}
