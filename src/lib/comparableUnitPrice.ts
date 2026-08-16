import type { OfferRow } from "@/lib/offerDisplay";
import { computeUnitPriceFields } from "@/lib/computeUnitPrice";
import { parseImportPrice } from "@/lib/parseImportPrice";
import { resolveComparablePackageQuantity } from "@/lib/resolveComparablePackageQuantity";
import { computeUnitBaseFields } from "@/lib/computeUnitBase";
import { extractPackHintsFromName } from "@/lib/offerNamePackHints";

/**
 * Určí `unit_base` + množství pro přepočet — preferuje DB sloupce, jinak pack_unit + pack_unit_qty
 * (typicky „250“ + „g“ u másla).
 */
export function resolveComparableUnitBaseAndQty(
  offer: OfferRow,
): { base: "g" | "ml" | "ks"; qty: number } | null {
  const resolved = resolveComparablePackageQuantity(offer);
  const fromPack = resolveComparablePackageQuantity({
    ...offer,
    unit_base: null,
    unit_base_qty: null,
    multipack_total_base_qty: null,
  });
  const fromText = textPackageQuantity(offer);

  if (resolved && fromPack && fromText) {
    const tolerance = Math.max(0.001, fromText.qty * 0.001);
    const packMatchesText =
      fromPack.base === fromText.base &&
      Math.abs(fromPack.qty - fromText.qty) <= tolerance;
    const resolvedMatchesText =
      resolved.base === fromText.base &&
      Math.abs(resolved.qty - fromText.qty) <= tolerance;
    if (packMatchesText && !resolvedMatchesText) return fromPack;
  }

  return resolved;
}

function textPackageQuantity(
  offer: OfferRow,
): { base: "g" | "ml"; qty: number } | null {
  const hints = extractPackHintsFromName(
    offer.extracted_name || offer.normalized_name,
  );
  if (!hints.unit || !hints.unitQty) return null;
  const fields = computeUnitBaseFields({
    pack_unit: hints.unit,
    pack_unit_qty: hints.unitQty,
  });
  if (
    (fields.unit_base !== "g" && fields.unit_base !== "ml") ||
    fields.unit_base_qty == null ||
    fields.unit_base_qty <= 0
  ) {
    return null;
  }
  const count = hints.packQty == null ? 1 : Number(hints.packQty);
  if (!Number.isFinite(count) || count <= 0) return null;
  return {
    base: fields.unit_base,
    qty: fields.unit_base_qty * count,
  };
}

/**
 * Pokud název obsahuje měřitelné balení, nesmí odporovat strukturovaným polím.
 * Chybějící textový údaj není chyba; pouze ho nelze použít jako další důkaz.
 */
export function hasConsistentComparablePackage(offer: OfferRow): boolean {
  const structured = resolveComparableUnitBaseAndQty(offer);
  if (!structured) return false;
  const fromText = textPackageQuantity(offer);
  if (!fromText) return true;
  if (structured.base !== fromText.base) return false;
  const tolerance = Math.max(0.001, fromText.qty * 0.001);
  return Math.abs(structured.qty - fromText.qty) <= tolerance;
}

/**
 * Jednotková cena odvozená z explicitně zvolené ceny. Díky tomu detail ani
 * srovnání nekombinují akční cenu s jednotkovou cenou uloženou pro price_total.
 */
export function comparableUnitPriceForPrice(
  offer: OfferRow,
  price: number | null,
): { value: number | null; unitLabel: string | null } {
  if (price == null || !hasConsistentComparablePackage(offer)) {
    return { value: null, unitLabel: null };
  }
  const resolved = resolveComparableUnitBaseAndQty(offer);
  if (!resolved) return { value: null, unitLabel: null };
  const computed = computeUnitPriceFields(price, resolved.base, resolved.qty);
  const unitLabel =
    resolved.base === "g"
      ? "CZK/kg"
      : resolved.base === "ml"
        ? "CZK/l"
        : "CZK/ks";
  return {
    value: computed.unit_price_value,
    unitLabel: computed.unit_price_value == null ? null : unitLabel,
  };
}

function storedUnitPrice(offer: OfferRow): {
  value: number;
  unitLabel: string;
} | null {
  const value = Number(offer.unit_price_value);
  const unitLabel = offer.unit_price_unit?.trim();
  if (!Number.isFinite(value) || value <= 0 || !unitLabel) return null;
  return { value, unitLabel };
}

/**
 * Primárně vrátí uloženou importní hodnotu. Pro starší nebo neúplné řádky ji
 * dopočítá ze stejného `price_total` a stejného množství jako importní pipeline.
 */
export function comparableUnitPriceFromOffer(offer: OfferRow): {
  value: number | null;
  unitLabel: string | null;
} {
  const stored = storedUnitPrice(offer);
  if (stored != null) return stored;

  const pay = parseImportPrice(offer.price_total);
  const resolved = resolveComparableUnitBaseAndQty(offer);
  if (pay == null || resolved == null) {
    return { value: null, unitLabel: null };
  }
  const { unit_price_value, unit_price_unit } = computeUnitPriceFields(
    pay,
    resolved.base,
    resolved.qty,
  );
  return {
    value: unit_price_value,
    unitLabel: unit_price_unit,
  };
}
