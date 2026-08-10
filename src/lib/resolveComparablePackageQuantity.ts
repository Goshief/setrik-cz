import { computeUnitBaseFields } from "./computeUnitBase";

export type ComparableUnitBase = "g" | "ml" | "ks";

type ComparablePackageFields = {
  unit_base?: unknown;
  unit_base_qty?: unknown;
  multipack_count?: unknown;
  multipack_total_base_qty?: unknown;
  pack_qty?: unknown;
  pack_unit?: unknown;
  pack_unit_qty?: unknown;
};

function parsePositiveFinite(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseMultipackCount(value: unknown): number | null {
  const parsed = parsePositiveFinite(value);
  return parsed != null && parsed > 1 ? parsed : null;
}

function normalizedStoredMeasurement(
  unit: unknown,
  quantity: unknown,
): { base: ComparableUnitBase; qty: number } | null {
  if (typeof unit !== "string") return null;
  const qty = parsePositiveFinite(quantity);
  if (qty == null) return null;
  const normalized = unit.trim().toLowerCase();
  if (normalized === "g" || normalized === "ml" || normalized === "ks") {
    return { base: normalized, qty };
  }
  if (normalized === "kg") return { base: "g", qty: qty * 1000 };
  if (normalized === "l") return { base: "ml", qty: qty * 1000 };
  return null;
}

/**
 * Určí základní jednotku a celkové porovnatelné množství celého balení.
 * U multipacku preferuje již odvozený součet; u starších neúplných řádků
 * jej bezpečně dopočítá ze stejné dvojice množství × počet kusů.
 */
export function resolveComparablePackageQuantity(
  fields: ComparablePackageFields,
): { base: ComparableUnitBase; qty: number } | null {
  const stored = normalizedStoredMeasurement(
    fields.unit_base,
    fields.unit_base_qty,
  );
  const fallbackUnits = computeUnitBaseFields({
    pack_unit: fields.pack_unit as string | null | undefined,
    pack_unit_qty: fields.pack_unit_qty as
      | number
      | string
      | null
      | undefined,
  });
  const fallback = normalizedStoredMeasurement(
    fallbackUnits.unit_base,
    fallbackUnits.unit_base_qty,
  );

  const measurement = stored ?? fallback;
  if (measurement == null) return null;
  const { base, qty: itemQty } = measurement;

  const explicitMultipackCount = parseMultipackCount(fields.multipack_count);
  const packQtyCandidate = parseMultipackCount(fields.pack_qty);
  const fallbackMultipackCount =
    packQtyCandidate != null &&
    Math.abs(packQtyCandidate - itemQty) > Math.max(0.001, itemQty * 0.001)
      ? packQtyCandidate
      : null;
  const multipackCount = explicitMultipackCount ?? fallbackMultipackCount;

  if (multipackCount == null) return { base, qty: itemQty };

  const storedTotal = parsePositiveFinite(fields.multipack_total_base_qty);
  if (storedTotal != null) return { base, qty: storedTotal };

  const computedTotal = itemQty * multipackCount;
  if (!Number.isFinite(computedTotal) || computedTotal <= 0) return null;

  return {
    base,
    qty: Math.round(computedTotal * 1000) / 1000,
  };
}
