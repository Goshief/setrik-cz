export type PromoType = "flyer" | "loyalty_card" | "sale_price" | "standard_offer";
export type PriceTotalType = "standard" | "sale" | "loyalty_card";
export type PromoDerivationAudit = {
  source: "input_flyer" | "derived_loyalty" | "derived_sale" | "derived_standard";
  reason: string;
};

function isTruthyFlag(value: unknown): boolean {
  if (value === true) return true;
  if (value === false || value == null) return false;
  if (typeof value === "string") {
    const s = value.trim().toLowerCase();
    return s === "true" || s === "1" || s === "t" || s === "yes";
  }
  if (typeof value === "number") return value === 1;
  return Boolean(value);
}

function isPriceAfterSalePresent(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string" && value.trim() === "") return false;
  return true;
}

/**
 * Podle polí z importu: věrnostní karta → akční cena → standard.
 */
export function computePromoType(product: Record<string, unknown>): PromoType {
  if (String(product.promo_type ?? "").trim().toLowerCase() === "flyer") {
    return "flyer";
  }
  if (isTruthyFlag(product.has_loyalty_card_price)) {
    return "loyalty_card";
  }
  if (isPriceAfterSalePresent(product.price_after_sale)) {
    return "sale_price";
  }
  return "standard_offer";
}

/** Auditní obálka nad existujícím cílovým odvozením promo typu. */
export function computePromoDerivation(product: Record<string, unknown>): {
  promo_type: PromoType;
  price_total_type: PriceTotalType;
  audit: PromoDerivationAudit;
} {
  const promo_type = computePromoType(product);
  const source = promo_type === "flyer"
    ? "input_flyer"
    : promo_type === "loyalty_card"
      ? "derived_loyalty"
      : promo_type === "sale_price"
        ? "derived_sale"
        : "derived_standard";
  return {
    promo_type,
    price_total_type: promo_type === "loyalty_card" ? "loyalty_card" : promo_type === "sale_price" ? "sale" : "standard",
    audit: { source, reason: `target-compatible ${source}` },
  };
}
