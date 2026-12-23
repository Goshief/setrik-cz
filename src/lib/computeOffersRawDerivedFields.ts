import { inferImportCategory } from "./inferImportCategory";
import {
  brandCanonical,
  canonicalizeNormalizedName,
  categoryCanonical,
  subcategoryCanonical,
} from "./canonicalFields";
import { computeBrandType } from "./computeBrandType";
import { computeComparableGroupKey } from "./computeComparableGroupKey";
import { computeDuplicateCandidateKey } from "./computeDuplicateCandidateKey";
import { computeMultipackFields } from "./computeMultipackFields";
import { computeProductFamilyKey } from "./computeProductFamilyKey";
import { computePromoType } from "./computePromoType";
import {
  computeReviewFields,
  type ReviewReason,
  type ReviewStatus,
} from "./computeReviewFields";
import { computeSubcategory } from "./computeSubcategory";
import { computeUnitBaseFields } from "./computeUnitBase";
import { computeUnitPriceFields } from "./computeUnitPrice";
import { normalizeExtractedName } from "./normalizeExtractedName";
import { parseImportPrice } from "./parseImportPrice";
import { PIPELINE_NOTE, PIPELINE_VERSION } from "./pipelineAudit";
import { resolveComparablePackageQuantity } from "./resolveComparablePackageQuantity";

/**
 * Všechna odvozená pole pro `offers_raw` – stejná pravidla jako `runImportBatch`.
 * Použití: insert i backfill existujících řádků.
 *
 * Pořadí: normalized_name → canonical vrstva → subcategory / promo → klíče z canonicalů.
 */
export function computeOffersRawDerivedFields(
  row: Record<string, unknown>,
): {
  normalized_name: string | null;
  normalized_name_canonical: string | null;
  brand_canonical: string | null;
  category_canonical: string | null;
  brand_type: ReturnType<typeof computeBrandType>;
  unit_base: string | null;
  unit_base_qty: number | null;
  unit_price_value: number | null;
  unit_price_unit: string | null;
  review_status: ReviewStatus;
  review_reason: ReviewReason;
  subcategory: string | null;
  subcategory_canonical: string | null;
  promo_type: ReturnType<typeof computePromoType>;
  duplicate_candidate_key: string | null;
  comparable_group_key: string | null;
  product_family_key: string | null;
  is_multipack: boolean;
  multipack_count: number | null;
  multipack_item_qty: number | null;
  multipack_item_unit: string | null;
  multipack_total_base_qty: number | null;
  pipeline_version: typeof PIPELINE_VERSION;
  pipeline_note: typeof PIPELINE_NOTE;
} {
  const price = parseImportPrice(row.price_total);

  const normalizedName = normalizeExtractedName(
    row.extracted_name as string | null | undefined,
  );

  const normalizedNameCanonical = canonicalizeNormalizedName(normalizedName);
  const brandCanonicalVal = brandCanonical(row.brand);
  const subcategory = computeSubcategory(normalizedName);
  // Only infer from established, specific subcategory rules; never guess unknown products.
  const inferredCategories: Record<string, string> = {
    "Máslo": "Mléčné výrobky",
    "Jogurty": "Mléčné výrobky",
    "Kolové nápoje": "Nápoje",
    "Pečivo": "Pečivo",
    "Uzeniny": "Maso a uzeniny",
    "Drůbeží maso": "Maso a uzeniny",
  };
  const categoryCanonicalVal = categoryCanonical(row.category) ??
    categoryCanonical(row.category_canonical) ??
    categoryCanonical(inferImportCategory(row.extracted_name)) ??
    categoryCanonical(subcategory ? inferredCategories[subcategory] : null);

  const review = computeReviewFields({
    pack_qty: row.pack_qty as number | string | null | undefined,
    pack_unit: row.pack_unit as string | null | undefined,
    pack_unit_qty: row.pack_unit_qty as number | string | null | undefined,
    brand: row.brand as string | null | undefined,
  });

  const units = computeUnitBaseFields({
    pack_unit: row.pack_unit as string | null | undefined,
    pack_unit_qty: row.pack_unit_qty as number | string | null | undefined,
  });

  const subcategoryCanonicalVal = subcategoryCanonical(subcategory);

  const brandType = computeBrandType(
    row.store_id as unknown,
    row.brand as unknown,
  );
  const promoType = computePromoType(row);

  const duplicateCandidateKey = computeDuplicateCandidateKey(
    normalizedNameCanonical,
    brandCanonicalVal,
    units.unit_base,
    promoType,
  );

  const comparableGroupKey = computeComparableGroupKey(
    normalizedNameCanonical,
    units.unit_base,
  );

  const productFamilyKey = computeProductFamilyKey(
    brandCanonicalVal,
    normalizedNameCanonical,
  );

  const multipack = computeMultipackFields(
    {
      pack_qty: row.pack_qty,
      pack_unit: row.pack_unit,
      pack_unit_qty: row.pack_unit_qty,
    },
    units,
  );

  const comparableQuantity = resolveComparablePackageQuantity({
    ...row,
    unit_base: units.unit_base,
    unit_base_qty: units.unit_base_qty,
    multipack_count: multipack.multipack_count,
    multipack_total_base_qty: multipack.multipack_total_base_qty,
  });

  const unitPrice = computeUnitPriceFields(
    price,
    comparableQuantity?.base ?? null,
    comparableQuantity?.qty ?? null,
  );

  return {
    normalized_name: normalizedName,
    normalized_name_canonical: normalizedNameCanonical,
    brand_canonical: brandCanonicalVal,
    category_canonical: categoryCanonicalVal,
    brand_type: brandType,
    unit_base: units.unit_base,
    unit_base_qty: units.unit_base_qty,
    unit_price_value: unitPrice.unit_price_value,
    unit_price_unit: unitPrice.unit_price_unit,
    review_status: review.review_status,
    review_reason: review.review_reason,
    subcategory,
    subcategory_canonical: subcategoryCanonicalVal,
    promo_type: promoType,
    duplicate_candidate_key: duplicateCandidateKey,
    comparable_group_key: comparableGroupKey,
    product_family_key: productFamilyKey,
    is_multipack: multipack.is_multipack,
    multipack_count: multipack.multipack_count,
    multipack_item_qty: multipack.multipack_item_qty,
    multipack_item_unit: multipack.multipack_item_unit,
    multipack_total_base_qty: multipack.multipack_total_base_qty,
    pipeline_version: PIPELINE_VERSION,
    pipeline_note: PIPELINE_NOTE,
  };
}
