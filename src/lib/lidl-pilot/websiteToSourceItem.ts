import { createHash } from "node:crypto";
import { classifyPilotScope } from "./pilotScope";
import {
  LIDL_RETAILER_ID,
  type LidlWebsiteProduct,
  type PriceType,
  type SalesChannel,
  type SourceItemDraft,
} from "./types";

const LIDL_ORIGIN = "https://www.lidl.cz";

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

function pragueYmd(unixSeconds: number | null | undefined): string | null {
  if (unixSeconds == null || !Number.isFinite(unixSeconds)) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(unixSeconds * 1000));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const ymd = `${values.year}-${values.month}-${values.day}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : null;
}

/**
 * Long-lived Lidl product identity from URL / p-id.
 * Accepts 10044513, p10044513, or /p/milkpol-maslo/p10044513.
 */
export function lidlExternalId(productId: number | string, canonicalUrl?: string | null): string {
  const fromUrl = text(canonicalUrl)?.match(/\/p(\d+)\/?$/i)?.[1];
  const raw = fromUrl ?? String(productId).trim();
  const digits = raw.replace(/^p/i, "").replace(/\D/g, "");
  if (!digits) {
    throw new Error("Lidl website product is missing a stable numeric id.");
  }
  return `p${digits}`;
}

function productUrl(canonicalUrl: string | null | undefined, externalId: string): string {
  const path = text(canonicalUrl);
  if (path?.startsWith("http")) return path;
  if (path?.startsWith("/")) return `${LIDL_ORIGIN}${path}`;
  return `${LIDL_ORIGIN}/p/${externalId}`;
}

function quantityFromBasePrice(basePriceText: string | null): {
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  unitBasis: string | null;
} {
  const raw = text(basePriceText);
  if (!raw) return { quantity: null, unit: null, unitPrice: null, unitBasis: null };

  const pack = raw.match(/^(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l|ks)\b/i);
  const unitPrice = raw.match(/(1\s*kg|100\s*g|1\s*l|100\s*ml|1\s*ks)\s*=\s*(\d+(?:[.,]\d+)?)/i);

  return {
    quantity: pack ? Number(pack[1]!.replace(",", ".")) : null,
    unit: pack ? pack[2]!.toLowerCase() : null,
    unitPrice: unitPrice ? Number(unitPrice[2]!.replace(",", ".")) : null,
    unitBasis: unitPrice ? unitPrice[1]!.replace(/\s+/g, " ") : null,
  };
}

function salesChannel(product: LidlWebsiteProduct): SalesChannel {
  const online = product.online === true || product.onlineAvailable === true;
  const storeOnly =
    product.availabilityType === "IN_STORE_FROM_FUTURE_DATE_RANGE" ||
    /pouze v prodejn/i.test(product.availabilityBadge ?? "") ||
    product.online === false ||
    product.onlineAvailable === false;

  if (online && !storeOnly) return "online";
  if (online && storeOnly) return "both";
  if (storeOnly || product.online === false) return "store";
  return "unknown";
}

function priceType(product: LidlWebsiteProduct): PriceType {
  if (finite(product.lidlPlusPrice) != null) return "club";
  const price = finite(product.price);
  const oldPrice = finite(product.oldPrice);
  if (oldPrice != null && price != null && oldPrice > price) return "promo";
  if (product.availabilityType === "IN_STORE_FROM_FUTURE_DATE_RANGE") return "promo";
  if (/pouze v prodejn/i.test(product.availabilityBadge ?? "")) return "promo";
  if (price != null) return "regular";
  return "unknown";
}

function gtinOf(product: LidlWebsiteProduct): string | null {
  const direct = text(product.gtin);
  if (direct) return direct.replace(/\s+/g, "");
  const first = product.eans?.find((value) => text(value));
  return first ? first.replace(/\s+/g, "") : null;
}

/**
 * Map Lidl website facts to a source_item draft.
 * Empty GTIN is kept as null and must never block ingest.
 */
export function websiteProductToSourceItem(product: LidlWebsiteProduct): SourceItemDraft {
  const externalId = lidlExternalId(product.productId, product.canonicalUrl);
  const rawName = text(product.fullTitle) ?? text(product.title);
  if (!rawName) {
    throw new Error(`Lidl website product ${externalId} is missing a name.`);
  }

  const pack = quantityFromBasePrice(product.basePriceText ?? null);
  const scope = classifyPilotScope({
    rawName,
    brand: product.brand,
    analyticsCategory: product.analyticsCategory,
    wonCategoryPrimary: product.wonCategoryPrimary,
  });
  const channel = salesChannel(product);
  const type = priceType(product);
  const gtin = gtinOf(product);

  return {
    retailer_id: LIDL_RETAILER_ID,
    source_type: "website",
    sales_channel: channel,
    price_type: type,
    external_id: externalId,
    product_url: productUrl(product.canonicalUrl, externalId),
    raw_name: rawName,
    raw_brand: text(product.brand),
    raw_quantity: pack.quantity,
    raw_unit: pack.unit,
    raw_price: finite(product.price),
    raw_regular_price: finite(product.oldPrice) || null,
    unit_price: finite(product.unitPrice) ?? pack.unitPrice,
    unit_price_basis: text(product.unitPriceBasis) ?? pack.unitBasis,
    image_url: text(product.imageUrl),
    image_source: text(product.imageUrl) ? "retailer" : null,
    valid_from:
      pragueYmd(product.validFrom) ?? pragueYmd(product.storeStartDate),
    valid_to: pragueYmd(product.validUntil) ?? pragueYmd(product.storeEndDate),
    availability: text(product.availabilityBadge) ?? (channel === "store" ? "store" : channel),
    loyalty:
      finite(product.lidlPlusPrice) != null
        ? { required: true, price: finite(product.lidlPlusPrice) }
        : null,
    page_number: null,
    bounding_box: null,
    category: scope.category,
    in_scope: scope.in_scope,
    gtin,
    fingerprint: createHash("sha256")
      .update(`${LIDL_RETAILER_ID}:${externalId}`)
      .digest("hex"),
  };
}
