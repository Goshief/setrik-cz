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

const BBOX_DECIMALS = 3;
const QUANTITY_DECIMALS = 6;
const PRICE_DECIMALS = 4;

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
  return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function canonicalText(value: string): string {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase("cs-CZ");
}

function canonicalNumber(value: number | null, decimals: number): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

function normalizeBoundingBox(value: BoundingBox | null | undefined): BoundingBox | null {
  if (!value) return null;
  const x = finite(value.x);
  const y = finite(value.y);
  const width = finite(value.width);
  const height = finite(value.height);
  if (x == null || y == null || width == null || height == null || width <= 0 || height <= 0) {
    return null;
  }
  return { x, y, width, height };
}

export function leafletFileChecksum(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function leafletImportKey(checksum: string): LeafletImportKey {
  if (!/^[a-f0-9]{64}$/i.test(checksum)) {
    throw new Error("Leaflet checksum must be a SHA-256 hex digest.");
  }
  return {
    retailer_id: LIDL_RETAILER_ID,
    source_type: "leaflet",
    source_checksum: checksum.toLowerCase(),
  };
}

function fromOcrCrop(crop: LeafletPageOffer["ocr_crop_bbox"]): BoundingBox | null {
  if (!crop) return null;
  return normalizeBoundingBox({ x: crop.x, y: crop.y, width: crop.w, height: crop.h });
}

export function leafletFingerprint(input: {
  pageNumber: number | null;
  rawName: string;
  quantity: number | null;
  unit: string | null;
  price: number | null;
  boundingBox: BoundingBox | null;
}): string {
  const box = normalizeBoundingBox(input.boundingBox);
  const unit = input.unit ? canonicalText(input.unit) : "";
  const serialized = JSON.stringify([
    input.pageNumber,
    canonicalText(input.rawName),
    canonicalNumber(input.quantity, QUANTITY_DECIMALS),
    unit.length ? unit : null,
    canonicalNumber(input.price, PRICE_DECIMALS),
    box
      ? [
          canonicalNumber(box.x, BBOX_DECIMALS),
          canonicalNumber(box.y, BBOX_DECIMALS),
          canonicalNumber(box.width, BBOX_DECIMALS),
          canonicalNumber(box.height, BBOX_DECIMALS),
        ]
      : null,
  ]);
  return sha256(serialized);
}

function priceType(loyaltyPrice: number | null, loyaltyRequired: boolean | null): PriceType {
  return loyaltyRequired === true || loyaltyPrice != null ? "club" : "promo";
}

/** Map parser facts to a source-item draft without assigning product identity. */
export function leafletCandidateToSourceItem(
  candidate: LeafletLayoutCandidate,
): SourceItemDraft | null {
  const rawName = text(candidate.product_name);
  if (!rawName) return null;

  const rawPrice = finite(candidate.price_sale);
  const loyaltyPrice = finite(candidate.price_loyalty);
  const boundingBox = normalizeBoundingBox(candidate.source_bbox);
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
    image_source: null,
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
  return leafletCandidateToSourceItem({
    page_no: offer.page_no,
    source_bbox: fromOcrCrop(offer.ocr_crop_bbox),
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
