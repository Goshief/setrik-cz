import type { OfferRow } from "@/lib/offerDisplay";
import { parseOfferDateYmd } from "@/lib/offerDisplay";
import { parsePrice, round2 } from "@/lib/parsePrice";
import { isTrustworthyStandardVsCurrent } from "@/lib/offerPriceTrust";

export type OfferPriceContext =
  | "display"
  | "shopping"
  | "comparison"
  | "unit-price";

export type EffectivePriceRole =
  | "corrected"
  | "sale"
  | "loyalty"
  | "standard"
  | "total"
  | "none";

export type OfferPriceSourceField =
  | "price_corrected_total"
  | "price_after_sale"
  | "price_with_loyalty_card"
  | "price_standard"
  | "price_total"
  | null;

export type OfferValidityState =
  | "active"
  | "future"
  | "expired"
  | "unknown";

export type OfferPriceBlockedReason =
  | "price_public_blocked"
  | "critical_price_anomaly"
  | "no_valid_price"
  | "expired"
  | "unknown_validity";

export type OfferPriceInput = {
  price_corrected_total?: unknown;
  price_after_sale?: unknown;
  price_with_loyalty_card?: unknown;
  price_standard?: unknown;
  price_total?: unknown;
  has_loyalty_card_price?: unknown;
  price_public_blocked?: unknown;
  price_anomaly_flag?: unknown;
  price_anomaly_severity?: unknown;
  valid_from?: unknown;
  valid_to?: unknown;
};

export type ResolvedOfferPrice = {
  effectivePrice: number | null;
  effectivePriceRole: EffectivePriceRole;
  requiresLoyaltyCard: boolean;
  referencePrice: number | null;
  savingsAmount: number | null;
  sourceField: OfferPriceSourceField;
  validityState: OfferValidityState;
  isPubliclyUsable: boolean;
  blockedReasons: OfferPriceBlockedReason[];
};

export type OfferPriceContextPolicy = {
  /** Role, kterĂ© smÄ›jĂ­ v danĂ©m kontextu vyhrĂˇt jako effectivePrice. */
  allowedEffectiveRoles: readonly Exclude<EffectivePriceRole, "none">[];
};

const ALL_EFFECTIVE_ROLES = [
  "corrected",
  "sale",
  "loyalty",
  "standard",
  "total",
] as const satisfies readonly Exclude<EffectivePriceRole, "none">[];

const UNCONDITIONAL_EFFECTIVE_ROLES = [
  "corrected",
  "sale",
  "standard",
  "total",
] as const satisfies readonly Exclude<EffectivePriceRole, "none">[];

/**
 * Kontexty zatĂ­m sdĂ­lejĂ­ jednu hierarchii. SamostatnĂ© politiky umoĹľnĂ­ pozdÄ›ji
 * omezit povolenĂ© role bez zavedenĂ­ dalĹˇĂ­ho resolveru.
 */
export const OFFER_PRICE_CONTEXT_POLICIES: Readonly<
  Record<OfferPriceContext, OfferPriceContextPolicy>
> = {
  display: { allowedEffectiveRoles: ALL_EFFECTIVE_ROLES },
  shopping: { allowedEffectiveRoles: UNCONDITIONAL_EFFECTIVE_ROLES },
  comparison: { allowedEffectiveRoles: UNCONDITIONAL_EFFECTIVE_ROLES },
  "unit-price": { allowedEffectiveRoles: ALL_EFFECTIVE_ROLES },
};

function isTruthyFlag(value: unknown): boolean {
  if (value === true) return true;
  if (value === false || value == null) return false;
  if (typeof value === "number") return value === 1;
  const normalized = String(value).trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "t";
}

function isCriticalPriceAnomaly(offer: OfferPriceInput): boolean {
  if (!isTruthyFlag(offer.price_anomaly_flag)) return false;

  const severity = String(offer.price_anomaly_severity ?? "")
    .trim()
    .toLowerCase();
  if (severity === "warning" || severity === "info" || severity === "low") {
    return false;
  }

  // StarĹˇĂ­ Ĺ™Ăˇdek mĹŻĹľe mĂ­t pouze boolean flag bez severity; bezpeÄŤnĂ˝ default je blokace.
  return true;
}

function resolveValidityState(
  offer: OfferPriceInput,
  today: string | Date | undefined,
): OfferValidityState {
  const todayYmd =
    today instanceof Date
      ? Number.isNaN(today.getTime())
        ? null
        : today.toISOString().slice(0, 10)
      : parseOfferDateYmd(today ?? new Date().toISOString().slice(0, 10));
  const from = parseOfferDateYmd(offer.valid_from);
  const to = parseOfferDateYmd(offer.valid_to);
  const hasRawTo = offer.valid_to != null && String(offer.valid_to).trim() !== "";

  if (todayYmd == null || from == null || (hasRawTo && to == null)) {
    return "unknown";
  }
  if (to != null && to < from) return "unknown";
  if (from > todayYmd) return "future";
  if (to != null && to < todayYmd) return "expired";
  return "active";
}

/**
 * JedinĂ˝ kontrakt pro interpretaci ceny nabĂ­dky. VybĂ­rĂ­ platnou efektivnĂ­ cenu,
 * oddÄ›luje podmĂ­nÄ›nou loyalty roli, urÄŤuje bezpeÄŤnou referenci a veĹ™ejnou pouĹľitelnost.
 */
export function resolveOfferPrice(
  offer: OfferPriceInput,
  context: OfferPriceContext = "display",
  today?: string | Date,
): ResolvedOfferPrice {
  const allowed = new Set(
    OFFER_PRICE_CONTEXT_POLICIES[context].allowedEffectiveRoles,
  );
  const corrected = parsePrice(offer.price_corrected_total);
  const sale = parsePrice(offer.price_after_sale);
  const loyalty = parsePrice(offer.price_with_loyalty_card);
  const standard = parsePrice(offer.price_standard);
  const total = parsePrice(offer.price_total);

  let effectivePrice: number | null = null;
  let effectivePriceRole: EffectivePriceRole = "none";
  let sourceField: OfferPriceSourceField = null;

  if (corrected != null && allowed.has("corrected")) {
    effectivePrice = corrected;
    effectivePriceRole = "corrected";
    sourceField = "price_corrected_total";
  } else if (total != null && allowed.has("total")) {
    effectivePrice = total;
    effectivePriceRole = "total";
    sourceField = "price_total";
  } else if (standard != null && allowed.has("standard")) {
    effectivePrice = standard;
    effectivePriceRole = "standard";
    sourceField = "price_standard";
  }

  const regularPrice = effectivePrice;
  if (
    sale != null &&
    allowed.has("sale") &&
    regularPrice != null &&
    sale < regularPrice
  ) {
    effectivePrice = sale;
    effectivePriceRole = "sale";
    sourceField = "price_after_sale";
  }

  const unconditionalPrice = effectivePrice;
  const hasLoyaltyCondition = isTruthyFlag(offer.has_loyalty_card_price);
  if (
    loyalty != null &&
    hasLoyaltyCondition &&
    allowed.has("loyalty") &&
    unconditionalPrice != null &&
    loyalty < unconditionalPrice
  ) {
    effectivePrice = loyalty;
    effectivePriceRole = "loyalty";
    sourceField = "price_with_loyalty_card";
  }

  let referencePrice: number | null = null;
  if (effectivePrice != null) {
    if (standard != null && standard > effectivePrice) {
      referencePrice = standard;
    } else {
      const fallbackReference =
        effectivePriceRole === "loyalty" ? unconditionalPrice : regularPrice;
      if (fallbackReference != null && fallbackReference > effectivePrice) {
        referencePrice = fallbackReference;
      }
    }
  }

  const savingsAmount =
    effectivePrice != null &&
    referencePrice != null &&
    referencePrice > effectivePrice
      ? Math.max(0, round2(referencePrice - effectivePrice))
      : null;

  const validityState = resolveValidityState(offer, today);
  const blockedReasons: OfferPriceBlockedReason[] = [];
  if (isTruthyFlag(offer.price_public_blocked)) {
    blockedReasons.push("price_public_blocked");
  }
  if (isCriticalPriceAnomaly(offer)) {
    blockedReasons.push("critical_price_anomaly");
  }
  if (effectivePrice == null) blockedReasons.push("no_valid_price");
  if (validityState === "expired") blockedReasons.push("expired");
  if (validityState === "unknown") blockedReasons.push("unknown_validity");

  return {
    effectivePrice,
    effectivePriceRole,
    requiresLoyaltyCard: effectivePriceRole === "loyalty",
    referencePrice,
    savingsAmount,
    sourceField,
    validityState,
    isPubliclyUsable: blockedReasons.length === 0,
    blockedReasons,
  };
}

export type PriceRole =
  | "final_display"
  | "reference_standard"
  | "after_sale"
  | "loyalty";

export type ResolvedDisplayPrice = {
  /** Kompatibilita s rozšířeným administračním cenovým auditem. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- compatibility fields retain their runtime scalar types.
  [field: string]: any;
  /** Co vidí uživatel jako hlavní cenu (odpovídá dřívějšímu price_total v letáku). */
  finalDisplayPrice: number;
  /** Referenční „běžná“ cena — jen pokud je důvěryhodná. */
  referenceStandard: number | null;
  finalDisplayRole: PriceRole;
  /** Stručné vysvětlení pro UI. */
  explainShort: string;
  /**
   * Alias pro BOD32 / admin / search pipeline (`buildOfferPriceSourceOfTruth`).
   * `null` = žádná platná hlavní cena (na rozdíl od `finalDisplayPrice`, které padá na 0).
   */
  effectivePrice: number | null;
  /** Alias: důvěryhodná reference před slevou. */
  priceBefore: number | null;
  /** Alias: věrnostní cena z řádku (nemění hlavní display). */
  priceWithCard: number | null;
  hasCardPrice: boolean;
  discountPercent: number | null;
};

/**
 * Jasně oddělené role cen — `price_total` je vždy hlavní zobrazená (leták),
 * ne „magické univerzální“ pole bez kontextu.
 *
 * Zachovává kompatibilní aliasy (`effectivePrice`, `priceBefore`, …) pro
 * `buildOfferPriceSourceOfTruth`, admin list a search ranking.
 */
export function resolveDisplayPriceModel(offer: OfferRow): ResolvedDisplayPrice {
  const current = parsePrice(offer.price_total);
  const standard = parsePrice(offer.price_standard);
  const afterSale = parsePrice(offer.price_after_sale);
  const loyalty = parsePrice(offer.price_with_loyalty_card);

  let main: number | null = current;
  let referenceStandard: number | null = null;
  let finalDisplayRole: PriceRole = "final_display";
  let explainShort = "Hlavní cena z letáku (price_total).";

  if (
    standard != null &&
    current != null &&
    isTrustworthyStandardVsCurrent(standard, current) &&
    standard > current
  ) {
    referenceStandard = standard;
    explainShort =
      "Sleva proti běžné ceně (price_standard oproti price_total z letáku).";
  } else if (
    current != null &&
    afterSale != null &&
    afterSale < current &&
    isTrustworthyStandardVsCurrent(current, afterSale)
  ) {
    /** Když v DB chybí `price_standard`, ale je nižší `price_after_sale` než `price_total`. */
    referenceStandard = current;
    main = afterSale;
    finalDisplayRole = "after_sale";
    explainShort =
      "Akční cena (price_after_sale) oproti hlavní částce u položky (price_total).";
  } else if (
    afterSale != null &&
    current != null &&
    Math.abs(afterSale - current) > 0.009
  ) {
    explainShort =
      "Hlavní cena z letáku; akční cena bez karty je uvedena zvlášť (price_after_sale).";
  } else if (
    loyalty != null &&
    current != null &&
    Math.abs(loyalty - current) > 0.009
  ) {
    explainShort = "Hlavní cena z letáku; cena se zákaznickou kartou je uvedena zvlášť.";
  }

  const effectivePrice = main != null && main > 0 ? main : null;
  const hasCardPrice =
    loyalty != null &&
    loyalty > 0 &&
    (isTruthyFlag(offer.has_loyalty_card_price) ||
      (effectivePrice != null && loyalty < effectivePrice));
  const discountPercent =
    referenceStandard != null &&
    effectivePrice != null &&
    referenceStandard > effectivePrice
      ? round2(((referenceStandard - effectivePrice) / referenceStandard) * 100)
      : null;

  return {
    finalDisplayPrice: effectivePrice ?? 0,
    referenceStandard,
    finalDisplayRole,
    explainShort,
    effectivePrice,
    priceBefore: referenceStandard,
    priceWithCard: loyalty != null && loyalty > 0 ? loyalty : null,
    hasCardPrice,
    discountPercent,
  };
}

export function promoTypeLabelCs(promo: string | null | undefined): string | undefined {
  if (promo == null || String(promo).trim() === "") return undefined;
  switch (String(promo).trim()) {
    case "loyalty_card":
      return "Zákaznická karta";
    case "flyer":
      return "Leták";
    case "sale_price":
      return "Akční cena";
    case "standard_offer":
      return "Běžná nabídka";
    default:
      return undefined;
  }
}
