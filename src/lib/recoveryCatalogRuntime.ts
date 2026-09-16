import { computeBrandType } from "@/lib/computeBrandType";
import type { OfferRow } from "@/lib/offerDisplay";
import { sanitizeOfferSearchInput } from "@/lib/offerSearch";
import {
  RECOVERY_BRANCHES,
  RECOVERY_LEAFLETS,
  RECOVERY_OFFER_ID_BASE,
  RECOVERY_OFFERS,
  type RecoveryBranch,
  type RecoveryLeaflet,
  type RecoveryOffer,
} from "@/lib/recoveryCatalog";
import type { StoreBranchRow } from "@/lib/storeBranches";

export type RecoveryCatalogFilter = {
  search?: string;
  storeId?: string;
  category?: string;
};

type BoundingBox = {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
};

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("cs-CZ")
    .replace(/\s+/g, " ")
    .trim();
}

function toOfferRow(offer: RecoveryOffer, index: number): OfferRow {
  return {
    id: String(RECOVERY_OFFER_ID_BASE + index),
    store_id: offer.store_id,
    extracted_name: offer.extracted_name,
    normalized_name: offer.normalized_name,
    product_family_key: offer.product_family_key,
    comparable_group_key: offer.comparable_group_key,
    price_total: offer.price_total,
    price_corrected_total: offer.price_total,
    price_standard: offer.price_standard,
    price_after_sale: offer.price_total,
    price_with_loyalty_card: null,
    has_loyalty_card_price: false,
    price_public_blocked: false,
    price_anomaly_flag: false,
    price_anomaly_severity: null,
    promo_type: offer.promo_type,
    brand: offer.brand,
    brand_type: computeBrandType(offer.store_id, offer.brand),
    category: offer.category,
    subcategory: offer.subcategory,
    pack_qty: offer.pack_qty,
    pack_unit: offer.pack_unit,
    pack_unit_qty: offer.pack_qty,
    unit_base: offer.unit_base,
    unit_base_qty: offer.unit_base_qty,
    multipack_count: null,
    multipack_item_qty: null,
    multipack_total_base_qty: null,
    valid_from: offer.valid_from,
    valid_to: offer.valid_to,
    is_active_today: true,
    is_future: false,
    unit_price_value: offer.unit_price_value,
    unit_price_unit: offer.unit_price_unit,
    image_url: offer.image_url,
    candidate_image_url: offer.image_url,
    approved_image_key: offer.image_key,
    suggested_image_key: offer.image_key,
    image_key: offer.image_key,
    candidate_image_key: offer.image_key,
    primary_image_asset_id: null,
    display_image_source_type: "catalog",
    image_admin_approved: true,
    image_shadow_disabled: false,
    image_shadow_review_status: null,
    source_type: offer.source_type,
    review_status: offer.review_status,
    review_reason: null,
    leaflet_id: offer.leaflet_id,
  };
}

const OFFER_ROWS: OfferRow[] = RECOVERY_OFFERS.map(toOfferRow);

export function recoveryOfferRows(): OfferRow[] {
  return OFFER_ROWS.map((row) => ({ ...row }));
}

export function findRecoveryOfferRowById(id: string): OfferRow | null {
  const match = OFFER_ROWS.find((row) => row.id === id);
  return match ? { ...match } : null;
}

export function filterRecoveryOfferRows(
  filters: RecoveryCatalogFilter = {},
): OfferRow[] {
  const search = normalizeText(sanitizeOfferSearchInput(filters.search ?? ""));
  const storeId = normalizeText(filters.storeId ?? "");
  const category = normalizeText(filters.category ?? "");

  return recoveryOfferRows().filter((offer) => {
    if (storeId && normalizeText(offer.store_id) !== storeId) return false;
    if (category && normalizeText(offer.category) !== category) return false;
    if (!search) return true;
    const haystack = normalizeText(
      [
        offer.extracted_name,
        offer.normalized_name,
        offer.brand,
        offer.category,
        offer.subcategory,
        offer.store_id,
      ].join(" "),
    );
    return haystack.includes(search);
  });
}

export function recoveryStoreBranches(retailerId?: string): StoreBranchRow[] {
  const wanted = normalizeText(retailerId ?? "");
  return RECOVERY_BRANCHES.filter((branch) =>
    wanted ? normalizeText(branch.retailer_id) === wanted : true,
  ).map(toStoreBranchRow);
}

export function findRecoveryStoreBranch(
  retailerId: string,
  branchId: string,
): StoreBranchRow | null {
  const wantedRetailer = normalizeText(retailerId);
  const wantedId = String(branchId).trim();
  const match = RECOVERY_BRANCHES.find(
    (branch) =>
      normalizeText(branch.retailer_id) === wantedRetailer &&
      branch.id === wantedId,
  );
  return match ? toStoreBranchRow(match) : null;
}

export function recoveryBranchesInBoundingBox(
  area: BoundingBox,
): StoreBranchRow[] {
  return RECOVERY_BRANCHES.filter(
    (branch) =>
      branch.latitude >= area.minLat &&
      branch.latitude <= area.maxLat &&
      branch.longitude >= area.minLon &&
      branch.longitude <= area.maxLon,
  ).map(toStoreBranchRow);
}

export function recoveryLeafletDocuments(): Array<
  RecoveryLeaflet & { has_stored_document: true; created_at: string }
> {
  return RECOVERY_LEAFLETS.map((leaflet, index) => ({
    ...leaflet,
    has_stored_document: true as const,
    created_at: `${leaflet.valid_from}T00:00:0${index}Z`,
  }));
}

function toStoreBranchRow(branch: RecoveryBranch): StoreBranchRow {
  return {
    id: branch.id,
    retailer_id: branch.retailer_id,
    branch_name: branch.branch_name,
    address_line: branch.address_line,
    city: branch.city,
    postal_code: branch.postal_code,
    latitude: branch.latitude,
    longitude: branch.longitude,
    is_active: true,
  };
}
