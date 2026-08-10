/** Minimální vstup pro výpočet jednotek (bez cyklického importu). */
export type PackFields = {
  pack_unit?: string | null;
  pack_unit_qty?: number | string | null;
};

function parsePackUnitQty(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const n = Number(String(value).trim());
  return Number.isFinite(n) ? n : null;
}

/**
 * Jednotky převedené na základní (g, ml, ks) po importu.
 * Neznámý pack_unit nebo chybějící pack_unit_qty → obě null.
 */
export function computeUnitBaseFields(product: PackFields): {
  unit_base: string | null;
  unit_base_qty: number | null;
} {
  const qty = parsePackUnitQty(product.pack_unit_qty);
  if (qty === null) {
    return { unit_base: null, unit_base_qty: null };
  }

  const raw = product.pack_unit;
  if (raw === null || raw === undefined) {
    return { unit_base: null, unit_base_qty: null };
  }

  const unit = String(raw).trim().toLowerCase();

  switch (unit) {
    case "kg":
      return { unit_base: "g", unit_base_qty: qty * 1000 };
    case "g":
      return { unit_base: "g", unit_base_qty: qty };
    case "l":
      return { unit_base: "ml", unit_base_qty: qty * 1000 };
    case "ml":
      return { unit_base: "ml", unit_base_qty: qty };
    case "ks":
      return { unit_base: "ks", unit_base_qty: qty };
    default:
      return { unit_base: null, unit_base_qty: null };
  }
}
