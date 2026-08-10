import { resolveComparablePackageQuantity } from "./resolveComparablePackageQuantity";

function parsePackQty(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const n = Number(String(value).trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * Multipack: pack_qty > 1.
 * `unit_base_qty` z computeUnitBaseFields = množství v základní jednotce pro jednu „položku“
 * v balení (např. 250 g); celkový objem multipacku = unit_base_qty × pack_qty.
 */
export function computeMultipackFields(
  row: {
    pack_qty?: unknown;
    pack_unit?: unknown;
    pack_unit_qty?: unknown;
  },
  units: { unit_base: string | null; unit_base_qty: number | null },
): {
  is_multipack: boolean;
  multipack_count: number | null;
  multipack_item_qty: number | null;
  multipack_item_unit: string | null;
  multipack_total_base_qty: number | null;
} {
  const pq = parsePackQty(row.pack_qty);
  const isMultipack = pq !== null && pq > 1;

  if (!isMultipack) {
    return {
      is_multipack: false,
      multipack_count: null,
      multipack_item_qty: null,
      multipack_item_unit: null,
      multipack_total_base_qty: null,
    };
  }

  const count = pq;
  const pu = row.pack_unit;
  const pqu = parsePackQty(row.pack_unit_qty);

  const multipack_item_unit =
    pu != null && String(pu).trim() !== ""
      ? String(pu).trim().toLowerCase()
      : null;

  const comparableQuantity = resolveComparablePackageQuantity({
    unit_base: units.unit_base,
    unit_base_qty: units.unit_base_qty,
    multipack_count: count,
  });
  const multipack_total_base_qty = comparableQuantity?.qty ?? null;

  return {
    is_multipack: true,
    multipack_count: count,
    multipack_item_qty: pqu,
    multipack_item_unit: multipack_item_unit,
    multipack_total_base_qty,
  };
}
