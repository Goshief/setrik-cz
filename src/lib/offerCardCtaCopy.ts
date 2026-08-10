/** Retail-native CTA microcopy for offer / letákové karty (no purchase guarantees). */

/** Primary link on offer cards — detail letákové nabídky. */
export const OFFER_CARD_CTA_VIEW_DETAIL = "Zobrazit akci";

export const OFFER_CARD_CTA_ADD_TO_LIST = "Přidat do Nabídkové karty";
export const OFFER_CARD_CTA_IN_LIST = "V Nabídkové kartě";
export const OFFER_CARD_CTA_ADDED = "Přidáno";

/** Tooltip / title when adding from přehled or tabulka. */
export const OFFER_CARD_CTA_ADD_TO_LIST_TITLE =
  "Přidat tuto letákovou nabídku do Nabídkové karty";

export const OFFER_CARD_CTA_IN_LIST_TITLE = "Nabídka je už v Nabídkové kartě";

/** Safe default when intent is missing or unknown. */
export const OFFER_CARD_CTA_FALLBACK = OFFER_CARD_CTA_VIEW_DETAIL;

/** Feed / deck tlačítka — stejný detail CTA jako na ProductCard. */
export const FEED_SEARCH_DETAIL_CTA = OFFER_CARD_CTA_VIEW_DETAIL;

/** Všechny výchozí retail CTA labely (testy, guardrails). */
export const OFFER_CARD_CTA_DEFAULT_LABELS = [
  OFFER_CARD_CTA_VIEW_DETAIL,
  OFFER_CARD_CTA_ADD_TO_LIST,
  OFFER_CARD_CTA_IN_LIST,
  OFFER_CARD_CTA_ADDED,
  FEED_SEARCH_DETAIL_CTA,
] as const;
