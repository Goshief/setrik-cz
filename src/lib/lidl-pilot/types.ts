/**
 * Lidl CZ food/drugstore pilot contracts.
 * Parser/website collectors emit facts only. Canonical product identity is out of scope here.
 */

export const LIDL_RETAILER_ID = "lidl" as const;

export type LidlRetailerId = typeof LIDL_RETAILER_ID;
export type SourceType = "leaflet" | "website";
export type SalesChannel = "store" | "online" | "both" | "unknown";
export type PriceType = "regular" | "promo" | "club" | "unknown";
export type ImageSource = "retailer";
export type PilotCategory =
  | "food"
  | "non_alcoholic_drink"
  | "drugstore"
  | "out_of_scope";

export type BoundingBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type LoyaltyFact = {
  required: boolean;
  price: number | null;
};

export type SourceItemDraft = {
  retailer_id: LidlRetailerId;
  source_type: SourceType;
  sales_channel: SalesChannel;
  price_type: PriceType;
  external_id: string | null;
  product_url: string | null;
  raw_name: string;
  raw_brand: string | null;
  raw_quantity: number | null;
  raw_unit: string | null;
  raw_price: number | null;
  raw_regular_price: number | null;
  unit_price: number | null;
  unit_price_basis: string | null;
  image_url: string | null;
  image_source: ImageSource | null;
  valid_from: string | null;
  valid_to: string | null;
  availability: string | null;
  loyalty: LoyaltyFact | null;
  page_number: number | null;
  /** Source evidence location. It is not a canonical product image. */
  bounding_box: BoundingBox | null;
  category: PilotCategory;
  in_scope: boolean;
  gtin: string | null;
  fingerprint: string;
};

/** Layout extractor candidate (leaflet-review-app ExtractedCandidate subset). */
export type LeafletLayoutCandidate = {
  candidate_key?: string | null;
  page_no?: number | null;
  source_bbox?: BoundingBox | null;
  source_text?: string | null;
  product_name?: string | null;
  brand?: string | null;
  pack_qty?: number | null;
  pack_unit?: string | null;
  pack_unit_qty?: number | null;
  pack_text?: string | null;
  price_sale?: number | null;
  price_standard?: number | null;
  price_loyalty?: number | null;
  price_per_unit?: number | null;
  price_per_unit_unit?: string | null;
  leaflet_valid_from?: string | null;
  leaflet_valid_to?: string | null;
  item_valid_from?: string | null;
  item_valid_to?: string | null;
  loyalty_required?: boolean | null;
  category?: string | null;
};

/** 21-field LidlPageOffer / LeafletProduct subset. */
export type LeafletPageOffer = {
  store_id?: string | null;
  source_type?: string | null;
  page_no?: number | null;
  valid_from?: string | null;
  valid_to?: string | null;
  extracted_name?: string | null;
  price_total?: number | null;
  pack_qty?: number | null;
  pack_unit?: string | null;
  pack_unit_qty?: number | null;
  price_standard?: number | null;
  typical_price_per_unit?: number | null;
  price_with_loyalty_card?: number | null;
  has_loyalty_card_price?: boolean | null;
  brand?: string | null;
  category?: string | null;
  raw_text_block?: string | null;
  ocr_crop_bbox?: { x: number; y: number; w: number; h: number } | null;
};

export type LidlWebsiteProduct = {
  productId: number | string;
  canonicalUrl?: string | null;
  title?: string | null;
  fullTitle?: string | null;
  brand?: string | null;
  analyticsCategory?: string | null;
  wonCategoryPrimary?: string | null;
  online?: boolean | null;
  onlineAvailable?: boolean | null;
  price?: number | null;
  oldPrice?: number | null;
  currency?: string | null;
  basePriceText?: string | null;
  unitPrice?: number | null;
  unitPriceBasis?: string | null;
  imageUrl?: string | null;
  gtin?: string | null;
  eans?: string[] | null;
  lidlPlusPrice?: number | null;
  storeStartDate?: number | null;
  storeEndDate?: number | null;
  validFrom?: number | null;
  validUntil?: number | null;
  availabilityBadge?: string | null;
  availabilityType?: string | null;
};

export type LeafletImportKey = {
  retailer_id: LidlRetailerId;
  source_type: "leaflet";
  source_checksum: string;
};
