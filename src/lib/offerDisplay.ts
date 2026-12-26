/** Sdílené čisté funkce pro zobrazení nabídek (server i client). */

import { computeBrandType } from "./computeBrandType";
import {
  extractPackHintsFromName,
  extractTitleBeforeFirstDigit,
} from "./offerNamePackHints";

/** Musí odpovídat sloupcům z `public.offers_visible` v select dotazu. */
export type OfferRow = {
  /**
   * Administrační nástroje pracují i s novějšími volitelnými sloupci z
   * offers_visible/offers_raw. Starší veřejný feed je nemusí selectovat.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- DB admin columns are schema-drift tolerant.
  [column: string]: any;
  import_id?: string | number | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON metadata is validated by consumers.
  editorial_source_metadata?: Record<string, any> | null;
  subcategory?: string | null;
  subcategory_canonical?: string | null;
  /** Transportní DTO; DB loadery musí hodnotu nejdřív ověřit jako `OfferId`. */
  id: string;
  store_id: string | number | null;
  extracted_name: string | null;
  normalized_name: string | null;
  normalized_name_canonical?: string | null;
  product_family_key?: string | null;
  /** Po doplnění sloupce do `offers_visible` ho přidej do selectu v page.tsx */
  comparable_group_key?: string | null;
  price_total: unknown;
  /** Opravená celková cena po validačním/correction kroku. */
  price_corrected_total?: unknown;
  /** Katalog / před slevou — jen pokud je ve view `offers_visible` (z `offers_raw`). */
  price_standard?: unknown;
  /** Akční cena bez karty (když je na letáku uvedena zvlášť). */
  price_after_sale?: unknown;
  /** Cena s věrnostní / zákaznickou kartou. */
  price_with_loyalty_card?: unknown;
  has_loyalty_card_price?: unknown;
  /** Cenové bezpečnostní signály předávané do jednotného resolveru. */
  price_public_blocked?: unknown;
  price_anomaly_flag?: unknown;
  price_anomaly_severity?: unknown;
  /** flyer | loyalty_card | sale_price | standard_offer | null */
  promo_type?: string | null;
  brand: string | null;
  /** private_label | manufacturer | null – z offers_visible */
  brand_type?: string | null;
  category: string | null;
  /** Pokud view sloupce neobsahuje, select je vynechán. */
  pack_qty?: unknown;
  pack_unit?: string | null;
  pack_unit_qty?: unknown;
  unit_base?: string | null;
  unit_base_qty?: unknown;
  /** Když pack_qty chybí, někdy je známý z multipack logiky (offers_raw). */
  multipack_count?: unknown;
  multipack_item_qty?: unknown;
  multipack_total_base_qty?: unknown;
  valid_from?: string | null;
  valid_to?: string | null;
  is_active_today?: unknown;
  is_future?: unknown;
  unit_price_value: unknown;
  unit_price_unit: string | null;
  image_url?: string | null;
  /** Někdy jen v `offers_raw` / generátoru — ořez z externího zdroje. */
  candidate_image_url?: string | null;
  approved_image_key?: string | null;
  suggested_image_key?: string | null;
  /** Obecný klíč ve Storage `product-types` (některá schémata DB místo approved/suggested). */
  image_key?: string | null;
  /** Klíč kandidáta (generátor / OFF) — není to URL, ale název objektu v bucketu. */
  candidate_image_key?: string | null;
  primary_image_asset_id?: string | null;
  display_image_source_type?: string | null;
  image_admin_approved?: unknown;
  image_shadow_disabled?: unknown;
  image_shadow_review_status?: string | null;
  /**
   * Vyplněné na serveru při načtení feedu (`fetchOffersForUserFeed` → `enrichOffersWithCardImageUrls`) — hotová veřejná URL.
   */
  card_image_url?: string | null;
  /** Rezervované fallback pole; kontrakt důvěryhodnosti sem obecný typ nevkládá. */
  card_image_fallback_url?: string | null;
  card_image_confidence?: string | null;
  card_image_source?: string | null;
  card_image_reason?: string | null;
  source_table?: string | null;
  source_type?: string | null;
  leaflet_id?: string | null;
  review_status: string | null;
  review_reason: string | null;
};

/** Platný klíč ve Storage `product-types` (ne prázdný, ne „placeholder“ z Letáků Admin). */
export function isUsableOfferImageKey(raw: string | null | undefined): boolean {
  const s = String(raw ?? "").trim();
  if (!s) return false;
  if (s.toLowerCase() === "placeholder") return false;
  return true;
}

export function isDbTrue(value: unknown): boolean {
  if (value === true) return true;
  if (value === false || value == null) return false;
  if (typeof value === "string")
    return value.toLowerCase() === "true" || value === "t";
  return Boolean(value);
}

/** Vrátí YYYY-MM-DD nebo null (ISO datum, timestamp řetězec, epoch ms). */
export function parseOfferDateYmd(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  }
  const s = String(value).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

function statusFromValidRange(
  offer: OfferRow,
  todayYmd: string,
): { active: boolean; future: boolean } {
  const from = parseOfferDateYmd(offer.valid_from) ?? "";
  const toRaw = parseOfferDateYmd(offer.valid_to);
  const to = toRaw ?? "9999-12-31";

  if (!from) {
    return { active: false, future: false };
  }

  if (from > todayYmd) {
    return { active: false, future: true };
  }
  if (from <= todayYmd && todayYmd <= to) {
    return { active: true, future: false };
  }
  return { active: false, future: false };
}

/**
 * Sloupce „Stav“ v tabulce: z DB (`is_active_today`, `is_future`), jinak výpočet z platnosti.
 * `todayYmd` = YYYY-MM-DD (UTC), stejné na serveru i v tabulce → bez rozdílu SSR/hydratace.
 * Pokud DB nastaví obojí najednou (nekonzistence), použije se výpočet z datumů.
 */
export function getOfferDisplayStatus(
  offer: OfferRow,
  todayYmd: string,
): { active: boolean; future: boolean } {
  const dbActive = isDbTrue(offer.is_active_today);
  const dbFuture = isDbTrue(offer.is_future);

  if (dbActive && dbFuture) {
    return statusFromValidRange(offer, todayYmd);
  }
  if (dbActive || dbFuture) {
    return { active: dbActive, future: dbFuture };
  }

  return statusFromValidRange(offer, todayYmd);
}

export function formatPrice(value: unknown): string {
  if (value == null) return "–";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "–";
  return n.toFixed(2);
}

/** Obě hodnoty vyplněné → zobrazíme srovnávací řádek. */
export function hasUnitPriceDisplay(offer: OfferRow): boolean {
  const v = offer.unit_price_value;
  const u = offer.unit_price_unit;
  if (v == null || u == null) return false;
  if (String(u).trim() === "") return false;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n > 0;
}

function packHints(offer: OfferRow) {
  return extractPackHintsFromName(offer.extracted_name);
}

/**
 * Jednotka balení (`pack_unit`); když chybí, `unit_base`, pak nápověda z názvu (např. ml, g).
 */
export function getDisplayPackUnit(offer: OfferRow): string | null {
  const pu = offer.pack_unit;
  if (pu != null && String(pu).trim() !== "") return String(pu).trim();
  const ub = offer.unit_base;
  if (ub != null && String(ub).trim() !== "") return String(ub).trim();
  return packHints(offer).unit;
}

function formatQtyLike(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  const n = Number(value);
  if (Number.isFinite(n)) return String(n);
  const s = String(value).trim();
  return s === "" ? null : s;
}

/**
 * Množství balení (počet kusů / multipack): `pack_qty`, pak `multipack_count`.
 * (Hmotnost/jednotkové množství je ve sloupci „Množství jednotky“.)
 */
export function getDisplayPackQty(offer: OfferRow): string | null {
  return (
    formatQtyLike(offer.pack_qty) ?? formatQtyLike(offer.multipack_count)
  );
}

/**
 * Množství jednotky: DB sloupce, pak název (např. 500 u 6×500 ml, 320 u 320 g).
 */
export function getDisplayPackUnitQty(offer: OfferRow): string | null {
  return (
    formatQtyLike(offer.pack_unit_qty) ??
    formatQtyLike(offer.unit_base_qty) ??
    formatQtyLike(offer.multipack_item_qty) ??
    packHints(offer).unitQty
  );
}

/**
 * Typ značky z DB; když NULL, odhad z `computeBrandType` — jako `brand` zkusíme i začátek názvu,
 * když je `brand` v DB prázdný.
 */
export function getDisplayBrandType(offer: OfferRow): string | null {
  const raw = offer.brand_type;
  if (raw != null && String(raw).trim() !== "") return String(raw).trim();
  const brandLike =
    offer.brand != null && String(offer.brand).trim() !== ""
      ? offer.brand
      : extractTitleBeforeFirstDigit(offer.extracted_name);
  return computeBrandType(offer.store_id, brandLike);
}

/**
 * Sloupec Značka: jen pokud je v datech z letáku/importu — jinak „není uvedeno“
 * (nederivujeme z názvu produktu typu „Máslo 250 g“ → „Máslo“).
 */
export function getDisplayBrandLabel(offer: OfferRow): string {
  const b = offer.brand;
  if (b != null && String(b).trim() !== "") return String(b).trim();
  return "není uvedeno";
}

/** Deterministické datum (žádné locale/TZ rozdíly SSR vs klient). */
export function formatDateCs(value: unknown): string {
  const ymd = parseOfferDateYmd(value);
  if (!ymd) return "–";
  const [y, mo, d] = ymd.split("-");
  return `${d}.${mo}.${y}`;
}
