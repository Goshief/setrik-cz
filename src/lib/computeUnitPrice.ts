/**
 * Srovnávací cena za běžnou jednotku (1 kg, 1 l, 1 ks).
 * Při chybějících vstupech nebo nepodporovaném unit_base → obě null.
 */
export function computeUnitPriceFields(
  priceTotal: number | null | undefined,
  unitBase: string | null,
  unitBaseQty: number | null,
): {
  unit_price_value: number | null;
  unit_price_unit: string | null;
} {
  if (
    priceTotal == null ||
    !Number.isFinite(priceTotal) ||
    priceTotal <= 0 ||
    unitBase == null ||
    unitBaseQty == null ||
    unitBaseQty <= 0
  ) {
    return { unit_price_value: null, unit_price_unit: null };
  }

  let raw: number;
  let unitLabel: string;

  switch (unitBase) {
    case "g":
      raw = (priceTotal / unitBaseQty) * 1000;
      unitLabel = "1 kg";
      break;
    case "ml":
      raw = (priceTotal / unitBaseQty) * 1000;
      unitLabel = "1 l";
      break;
    case "ks":
      raw = priceTotal / unitBaseQty;
      unitLabel = "1 ks";
      break;
    default:
      return { unit_price_value: null, unit_price_unit: null };
  }

  const unit_price_value = Math.round(raw * 100) / 100;

  if (!Number.isFinite(unit_price_value) || unit_price_value <= 0) {
    return { unit_price_value: null, unit_price_unit: null };
  }

  return {
    unit_price_value,
    unit_price_unit: unitLabel,
  };
}
