import { computeOffersRawDerivedFields } from "./computeOffersRawDerivedFields";
import type { ImportId } from "./offerId";

export const OFFERS_RAW_IMAGE_COLUMN_KEYS = [
  "image_url",
  "candidate_image_url",
  "approved_image_key",
  "suggested_image_key",
  "image_key",
  "candidate_image_key",
  "primary_image_asset_id",
  "display_image_source_type",
  "image_review_status",
] as const;

/** Jediný kontrakt polí zapisovaných importními cestami do `offers_raw`. */
export const OFFERS_RAW_INSERT_COLUMN_KEYS = [
  "import_id",
  "store_id",
  "source_type",
  "source_url",
  "valid_from",
  "valid_to",
  "extracted_name",
  "price_total",
  "currency",
  "pack_qty",
  "pack_unit",
  "pack_unit_qty",
  "price_standard",
  "typical_price_per_unit",
  "price_after_sale",
  "price_with_loyalty_card",
  "has_loyalty_card_price",
  "total_unit_2",
  "notes",
  "brand",
  "brand_type",
  "category",
  "subcategory",
  "inserted_at",
  "review_status",
  "review_reason",
  "normalized_name",
  "normalized_name_canonical",
  "brand_canonical",
  "category_canonical",
  "subcategory_canonical",
  "unit_base",
  "unit_base_qty",
  "unit_price_value",
  "unit_price_unit",
  "is_multipack",
  "multipack_count",
  "multipack_item_qty",
  "multipack_item_unit",
  "multipack_total_base_qty",
  "duplicate_candidate_key",
  "comparable_group_key",
  "product_family_key",
  "promo_type",
  "pipeline_version",
  "pipeline_note",
  ...OFFERS_RAW_IMAGE_COLUMN_KEYS,
] as const;

export type OffersRawInsertColumn =
  (typeof OFFERS_RAW_INSERT_COLUMN_KEYS)[number];

export type OffersRawInsertRow = Partial<
  Record<OffersRawInsertColumn, unknown>
> & {
  import_id: ImportId;
  price_total: number;
};

export function omitUndefined<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined),
  ) as T;
}

export function buildOffersRawInsertRow(
  source: Record<string, unknown>,
  required: { importId: ImportId; priceTotal: number },
): OffersRawInsertRow {
  const base: Record<string, unknown> = {
    import_id: required.importId,
    price_total: required.priceTotal,
  };

  for (const key of OFFERS_RAW_INSERT_COLUMN_KEYS) {
    if (key === "import_id" || key === "price_total") continue;
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      base[key] = source[key];
    }
  }

  const derived = computeOffersRawDerivedFields({
    ...base,
    price_total: required.priceTotal,
  });

  return omitUndefined({
    ...base,
    ...derived,
    import_id: required.importId,
    price_total: required.priceTotal,
  }) as OffersRawInsertRow;
}
