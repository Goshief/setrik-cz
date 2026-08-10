import type { OfferRow } from "@/lib/offerDisplay";
import { displayNameFromOffer } from "@/domain/offers/normalizeName";

type DisplayUnit = "g" | "kg" | "ml" | "l" | "ks";

function positiveNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed =
    typeof value === "number"
      ? value
      : Number(String(value).trim().replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function displayUnit(value: unknown): DisplayUnit | null {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (normalized === "g" || normalized === "gram" || normalized === "grams") {
    return "g";
  }
  if (
    normalized === "kg" ||
    normalized === "kilogram" ||
    normalized === "kilograms"
  ) {
    return "kg";
  }
  if (normalized === "ml" || normalized === "milliliter") return "ml";
  if (normalized === "l" || normalized === "liter" || normalized === "litre") {
    return "l";
  }
  if (
    normalized === "ks" ||
    normalized === "pcs" ||
    normalized === "pc" ||
    normalized === "piece"
  ) {
    return "ks";
  }
  return null;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
    useGrouping: false,
  }).format(value);
}

function humanMeasurement(
  quantity: number,
  unit: DisplayUnit,
): { quantity: number; unit: DisplayUnit } {
  if (unit === "kg" && quantity < 1) {
    return { quantity: quantity * 1000, unit: "g" };
  }
  if (unit === "l" && quantity < 1) {
    return { quantity: quantity * 1000, unit: "ml" };
  }
  if (unit === "g" && quantity >= 1000 && quantity % 1000 === 0) {
    return { quantity: quantity / 1000, unit: "kg" };
  }
  if (unit === "ml" && quantity >= 1000 && quantity % 1000 === 0) {
    return { quantity: quantity / 1000, unit: "l" };
  }
  return { quantity, unit };
}

/**
 * Jedna uživatelská hodnota balení. Importní `pack_qty` někdy omylem
 * opakuje `pack_unit_qty` (0.25 + 0.25 kg); stejná čísla proto neskládáme.
 */
export function formatOfferPackaging(offer: OfferRow): string | null {
  const rawUnit = displayUnit(offer.pack_unit) ?? displayUnit(offer.unit_base);
  if (!rawUnit) return null;

  const unitQuantity =
    positiveNumber(offer.pack_unit_qty) ??
    positiveNumber(offer.unit_base_qty) ??
    positiveNumber(offer.multipack_item_qty) ??
    positiveNumber(offer.pack_qty);
  if (unitQuantity == null) return null;

  const explicitMultipack = positiveNumber(offer.multipack_count);
  const packQuantity = positiveNumber(offer.pack_qty);
  const multipackCount =
    explicitMultipack != null && explicitMultipack > 1
      ? explicitMultipack
      : packQuantity != null &&
          Number.isInteger(packQuantity) &&
          packQuantity > 1 &&
          Math.abs(packQuantity - unitQuantity) > 0.0001
        ? packQuantity
        : null;

  const human = humanMeasurement(unitQuantity, rawUnit);
  const measurement = `${formatNumber(human.quantity)} ${human.unit}`;
  return multipackCount != null
    ? `${formatNumber(multipackCount)} × ${measurement}`
    : measurement;
}

export type OfferPackagingPresentation = {
  name: string;
  packaging: string | null;
};

/**
 * Společná prezentační dvojice pro nabídku: čistý název a balení jsou oddělené.
 * Raw hodnoty nabídky ani její identita se tím nemění.
 */
export function getOfferPackagingPresentation(
  offer: OfferRow,
): OfferPackagingPresentation {
  return {
    name: displayNameFromOffer(offer),
    packaging: formatOfferPackaging(offer),
  };
}

/** Textová varianta pro clipboard nebo kompaktní seznam bez samostatných elementů. */
export function formatOfferNameWithPackaging(offer: OfferRow): string {
  const { name, packaging } = getOfferPackagingPresentation(offer);
  return packaging ? `${name} · ${packaging}` : name;
}
