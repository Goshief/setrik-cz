import { createHash } from "node:crypto";
import { classifyPilotScope } from "./pilotScope";
import {
  LIDL_RETAILER_ID,
  type BoundingBox,
  type LeafletImportKey,
  type LeafletLayoutCandidate,
  type LeafletPageOffer,
  type PriceType,
  type SourceItemDraft,
} from "./types";

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length ? trimmed : null;
}

function finite(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function isoDate(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function leafletFileChecksum(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function leafletImportKey(checksum: string): LeafletImportKey {
  return {
    retailer_id: LIDL_RETAILER_ID,
    source_type: "leaflet",
    source_checksum: checksum,
  };
}

function fromOcrCrop(crop: LeafletPageOffer["ocr_crop_bbox"]): BoundingBox | null {
  if (!crop) return null;
  const x = finite(crop.x);
  const y = finite(crop.y);
  const width = finite(crop.w);
  const height = finite(crop.h);
  if (x == null || y == null || width == null || height == null) return null;
  if (width <= 0 || height <= 0) return null;
  return { x, y, width, height };
}

function leafletFingerprint(input: {
  pageNumber: number | null;
  rawName: string;
  quantity: number | null;
  unit: string | null;
  price: number | null;
  boundingBox: BoundingBox | null;
}): string {
  return sha256(
    JSON.stringify({
      retailer: LIDL_RETAILER_ID,
      source_type: "leaflet",
      page_number: input.pageNumber,
      normalized_name: input.rawName.toLocaleLowerCase("cs"),
      quantity: input.quantity,
      unit: input.unit,
      price: input.price,
      bounding_box: input.boundingBox,
    }),
  );
}

function priceType(loyaltyPrice: number | null, loyaltyRequired: boolean | null): PriceType {
  if (loyaltyRequired === true || loyaltyPrice != null) return "club";
  return "promo";
}

/**
 * Map leaflet-review-app facts to a source_item draft.
 * Does not assign canonical product identity. GTIN is always null here.
 */
export function leafletCandidateToSourceItem(
  candidate: LeafletLayoutCandidate,
): SourceItemDraft | null {
  const rawName = text(candidate.product_name);
  if (!rawName) return null;

  const rawPrice = finite(candidate.price_sale);
  const loyaltyPrice = finite(candidate.price_loyalty);
  const boundingBox = candidate.source_bbox ?? null;
  const scope = classifyPilotScope({
    rawName,
    brand: candidate.brand,
    sourceText: candidate.source_text,
    parserCategory: candidate.category,
  });
  const quantity = finite(candidate.pack_unit_qty);
  const unit = text(candidate.pack_unit)?.toLowerCase() ?? null;
  const pageNumber =
    candidate.page_no != null && Number.isFinite(candidate.page_no)
      ? Math.floor(candidate.page_no)
      : null;

  return {
    retailer_id: LIDL_RETAILER_ID,
    source_type: "leaflet",
    sales_channel: "store",
    price_type: priceType(loyaltyPrice, candidate.loyalty_required ?? null),
    external_id: null,
    product_url: null,
    raw_name: rawName,
    raw_brand: text(candidate.brand),
    raw_quantity: quantity,
    raw_unit: unit,
    raw_price: rawPrice,
    raw_regular_price: finite(candidate.price_standard),
    unit_price: finite(candidate.price_per_unit),
    unit_price_basis: text(candidate.price_per_unit_unit),
    image_url: null,
    image_source: boundingBox ? "leaflet_crop" : null,
    valid_from: isoDate(candidate.item_valid_from) ?? isoDate(candidate.leaflet_valid_from),
    valid_to: isoDate(candidate.item_valid_to) ?? isoDate(candidate.leaflet_valid_to),
    availability: "store",
    loyalty:
      candidate.loyalty_required === true || loyaltyPrice != null
        ? { required: candidate.loyalty_required === true, price: loyaltyPrice }
        : null,
    page_number: pageNumber,
    bounding_box: boundingBox,
    category: scope.category,
    in_scope: scope.in_scope,
    gtin: null,
    fingerprint: leafletFingerprint({
      pageNumber,
      rawName,
      quantity,
      unit,
      price: rawPrice,
      boundingBox,
    }),
  };
}

export function leafletPageOfferToSourceItem(offer: LeafletPageOffer): SourceItemDraft | null {
  const crop = fromOcrCrop(offer.ocr_crop_bbox);
  return leafletCandidateToSourceItem({
    page_no: offer.page_no,
    source_bbox: crop,
    source_text: offer.raw_text_block,
    product_name: offer.extracted_name,
    brand: offer.brand,
    pack_qty: offer.pack_qty,
    pack_unit: offer.pack_unit,
    pack_unit_qty: offer.pack_unit_qty,
    price_sale: offer.price_total,
    price_standard: offer.price_standard,
    price_loyalty: offer.price_with_loyalty_card,
    price_per_unit: offer.typical_price_per_unit,
    leaflet_valid_from: offer.valid_from,
    leaflet_valid_to: offer.valid_to,
    loyalty_required: offer.has_loyalty_card_price === true,
    category: offer.category,
  });
}
