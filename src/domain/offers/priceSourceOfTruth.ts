/**
 * BOD 32 — jednotný zdroj pravdy pro cenová pole napříč homepage DTO / export (přes OfferPresentationModel).
 * Nemění výpočet cen — klassifikuje a exponuje stejná čísla jako `resolveDisplayPriceModel` + jednotky z řádku.
 */

import type { OfferRow } from "@/lib/offerDisplay";
import type { PriceAnomalyDecision } from "@/lib/priceAnomalyDetection";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import type { ResolvedDisplayPrice } from "@/domain/offers/priceModel";
import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import { parsePrice } from "@/lib/parsePrice";

export const BOD32_PRICE_SOURCE_CONTRACT_VERSION = "bod32.price_source_of_truth.v1" as const;

export type PriceSourceKind =
  | "exact"
  | "inferred"
  | "calculated"
  | "fallback"
  | "rejected"
  | "missing";

export type OfferPriceSourceOfTruth = {
  contract_version: typeof BOD32_PRICE_SOURCE_CONTRACT_VERSION;
  /** Primární řádek karty (po blokaci anomaly — null = veřejně neukazovat číslo). */
  currentPrice: number | null;
  /** Referenční cena před slevou (standard / před akcí), po blokaci null. */
  originalPrice: number | null;
  /** Odděleně vedená věrnostní cena z price modelu, po blokaci null. */
  loyaltyPrice: number | null;
  /** Kanonická efektivní cena z doménového modelu (před UI blokací — pro audit). */
  effectivePrice: number | null;
  unitPrice: number | null;
  unitPriceUnit: string | null;
  /** Klasifikace primární „aktuální“ ceny (current / effective význam). */
  priceSourceKind: PriceSourceKind;
  /** Klasifikace jednotkové ceny z řádku nabídky. */
  unitPriceSourceKind: PriceSourceKind;
  /** Krátký auditní důvod (zděděný explain + klasifikace). */
  reason: string;
  /** Pole sdílená s prezentační vrstvou — jeden zdroj pro štítky / savings. */
  discountPercent: number | null;
  finalDisplayRole: ResolvedDisplayPrice["finalDisplayRole"];
  hasCardPrice: boolean;
  explainShort: string;
};

function metaSource(
  offer: OfferRow,
  key: "price_total" | "unit_price",
): string | null {
  const block = offer.editorial_source_metadata?.[key] as
    | { source?: unknown }
    | undefined;
  const s = block?.source;
  return typeof s === "string" ? s.trim().toLowerCase() : null;
}

function mapMetaSourceKind(metaSrc: string | null): PriceSourceKind | null {
  if (!metaSrc) return null;
  if (metaSrc === "inferred") return "inferred";
  if (metaSrc === "fallback") return "fallback";
  if (metaSrc === "calculated") return "calculated";
  if (metaSrc === "rejected") return "rejected";
  return null;
}

function classifyPrimaryPriceSource(
  offer: OfferRow,
  priceModel: ResolvedDisplayPrice,
  anomaly: PriceAnomalyDecision,
): PriceSourceKind {
  if (anomaly.publicBlocked) return "rejected";
  if (priceModel.effectivePrice == null) return "missing";

  const fromMeta = mapMetaSourceKind(metaSource(offer, "price_total"));
  if (fromMeta != null) return fromMeta;

  const col = String(offer.price_total_type ?? "").trim().toLowerCase();
  if (col === "inferred") return "inferred";
  if (col === "fallback") return "fallback";

  if (priceModel.finalDisplayRole === "after_sale") return "calculated";

  return "exact";
}

function classifyUnitPriceSource(
  offer: OfferRow,
  anomaly: PriceAnomalyDecision,
  unitRaw: number | null,
): PriceSourceKind {
  if (anomaly.publicBlocked) return "rejected";
  if (unitRaw == null) return "missing";

  const fromMeta = mapMetaSourceKind(metaSource(offer, "unit_price"));
  if (fromMeta != null) return fromMeta;

  return "exact";
}

/**
 * Jednotný výstup pro homepage/export pipeline (`buildOfferPresentationModel` → DTO).
 */
/**
 * Jedna doménová volba platné ceny pro planner (věrnostní režim vs běžný výběr podle price modelu).
 * Drží stejnou prioritu jako legacy `selectChosenPrice`, bez paralelního `parsePrice` žebříku v planneru.
 */
export function selectPlannerPayablePrice(
  offer: OfferRow,
  loyaltyMode: boolean,
): { price: number; priceType: string } | null {
  const anomaly = detectPriceAnomaly(offer);
  if (anomaly.publicBlocked) return null;

  const pm = resolveDisplayPriceModel(offer);
  if (loyaltyMode && pm.priceWithCard != null && pm.priceWithCard > 0) {
    return { price: pm.priceWithCard, priceType: "price_with_loyalty_card" };
  }
  if (pm.effectivePrice != null && pm.effectivePrice > 0) {
    const priceType =
      pm.finalDisplayRole === "after_sale" ? "price_after_sale" : "price_total";
    return { price: pm.effectivePrice, priceType };
  }

  const standard = parsePrice(offer.price_standard);
  if (standard != null && standard > 0) {
    return { price: standard, priceType: "price_standard" };
  }
  return null;
}

export function buildOfferPriceSourceOfTruth(offer: OfferRow): OfferPriceSourceOfTruth {
  const anomaly = detectPriceAnomaly(offer);
  const priceModel = resolveDisplayPriceModel(offer);

  const effectivePrice = priceModel.effectivePrice;
  const originalPrice = priceModel.priceBefore;
  const loyaltyPrice = priceModel.priceWithCard;

  const unitRaw =
    offer.unit_price_value != null && Number.isFinite(Number(offer.unit_price_value))
      ? Number(offer.unit_price_value)
      : null;

  const priceSourceKind = classifyPrimaryPriceSource(offer, priceModel, anomaly);
  const unitPriceSourceKind = classifyUnitPriceSource(offer, anomaly, unitRaw);

  const blocked = anomaly.publicBlocked;
  const reasonParts = [
    priceModel.explainShort,
    `primary_kind=${priceSourceKind}`,
    `unit_kind=${unitPriceSourceKind}`,
  ];
  if (blocked) {
    reasonParts.push(`anomaly=${anomaly.type}`);
  }

  return {
    contract_version: BOD32_PRICE_SOURCE_CONTRACT_VERSION,
    effectivePrice,
    currentPrice: blocked ? null : effectivePrice,
    originalPrice: blocked ? null : originalPrice,
    loyaltyPrice: blocked ? null : loyaltyPrice,
    unitPrice: blocked ? null : unitRaw,
    unitPriceUnit: blocked ? null : offer.unit_price_unit ?? null,
    priceSourceKind,
    unitPriceSourceKind,
    reason: reasonParts.join(" | "),
    discountPercent: blocked ? null : priceModel.discountPercent,
    finalDisplayRole: priceModel.finalDisplayRole,
    hasCardPrice: blocked ? false : priceModel.hasCardPrice,
    explainShort: priceModel.explainShort,
  };
}
