import type { RecommendationReasonCode } from "@/domain/offers/recommendation";
import type {
  OfferImageConfidence,
  OfferImageSource,
} from "@/lib/offerImageTrust";

/** Tvar karty produktu na přehledové stránce (viz „Šetřík“ vize). */
export type ProductCardData = {
  /** Volitelná administrační preview metadata; veřejná karta je ignoruje. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- optional admin preview metadata is pass-through.
  [field: string]: any;
  id: string;
  name: string;
  store: string;
  imageUrl?: string | null;
  /** Ověřený obecný produktový typ, vykreslený jen jako označený ilustrační fallback. */
  imageFallbackUrl?: string | null;
  imageConfidence?: OfferImageConfidence;
  imageSource?: OfferImageSource;
  /** Aktuální (akční) cena — `price_total` z DB. */
  currentPrice: number;
  /**
   * Cena před slevou — jen pokud je v datech (např. `price_standard`) a je vyšší než `currentPrice`.
   * Jinak stejné jako `currentPrice` a `hasSale` je false.
   */
  originalPrice: number;
  /** True jen když máme obě ceny a původní > aktuální (reálná sleva). */
  hasSale: boolean;
  /**
   * Popisek hlavní ceny (`price_total`) — aby bylo jasné, zda jde o akci, kartu apod.
   * Když chybí, ProductCard použije výchozí „Po slevě“ / „Cena“.
   */
  primaryPriceLabel?: string;
  /** Akční cena bez karty — zobrazí se jen když se liší od hlavní ceny. */
  afterSalePrice?: number | null;
  showAfterSaleLine?: boolean;
  /** Cena se zákaznickou kartou — zobrazí se jen když se liší od hlavní ceny. */
  loyaltyPrice?: number | null;
  hasLoyaltyCard?: boolean;
  showLoyaltyLine?: boolean;
  validUntil?: string;
  validFrom?: string;
  unitPriceValue?: number | null;
  unitPriceUnit?: string | null;
  status: "buy" | "wait" | "not-worth";
  /** Pouze pokud `review_reason` obsahuje explicitní značku ověření. */
  oftenDiscounted: boolean;
  saleSoon: boolean;
  /** Pro nákupní seznam a detail v Hledání — id nabídky z DB */
  offerIdRaw?: string;
  /** Kanonický slug pro `?nabidka=` na `/hledani` */
  detailSlug?: string;
  /** Odkaz na detail v Hledání (bez dalších filtrů v URL) */
  detailPath?: string;
  categoryRaw?: string | null;
  /** Kanonická kategorie (mapa z raw). */
  canonicalCategoryLabel?: string;
  storeIdRaw?: string | null;
  /** Pro párování „název v obchodě“ */
  nameHint?: string;
  /** Krátký štítek z `promo_type` (Leták / S kartou / …). */
  promoBadge?: string;
  /** Doplňující text pod cenou (např. hlavní cena = s kartou). */
  promoHint?: string;
  /** Stručný důvod doporučení (s důkazem / konzervativní). */
  recommendationReason?: string;
  reasonCode?: RecommendationReasonCode;
  /** Referenční cena (běžná) když je k dispozici. */
  referencePrice?: number;
  discountPercent?: number;
  /** Proč je zobrazena hlavní cena. */
  priceExplainShort?: string;
  /** Sekce přehledu podle explicitních pravidel. */
  prehledSection: "buy-now" | "sale-soon" | "often-discounted" | "none";
  /** Globální štítek „data platná k …“ (stejné pro celý feed). */
  dataAsOfYmd?: string;
  /** Stav řádku z feedu (offers_visible / offers_raw). */
  reviewStatus?: string | null;
  /** Zdrojová tabulka, pokud je ve feedu k dispozici. */
  sourceTable?: string | null;
};

export type FilterType = "all" | "buy-now" | "sale-soon" | "often-discounted";
