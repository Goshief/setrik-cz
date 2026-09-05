import { getOfferPipelineMode } from "@/domain/offers/env";
import { guardUserFacingOffer } from "@/domain/offers/guards";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import {
  hasSameComparablePackage,
  hasSameProductIdentity,
  normalizedProductFamilyKey,
} from "@/lib/offerDetailContext";
import type { OfferRow } from "@/lib/offerDisplay";
import { filterOffersForPublicSearch } from "@/lib/offerInternalTestFilter";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { isSupabaseEnvComplete } from "@/lib/supabaseEnv";

const SAME_PRODUCT_SELECT = [
  "id",
  "store_id",
  "extracted_name",
  "normalized_name",
  "normalized_name_canonical",
  "product_family_key",
  "comparable_group_key",
  "price_total",
  "price_corrected_total",
  "price_standard",
  "price_after_sale",
  "price_with_loyalty_card",
  "has_loyalty_card_price",
  "price_public_blocked",
  "price_anomaly_flag",
  "price_anomaly_severity",
  "promo_type",
  "brand",
  "brand_type",
  "category",
  "pack_qty",
  "pack_unit",
  "pack_unit_qty",
  "unit_base",
  "unit_base_qty",
  "multipack_count",
  "multipack_item_qty",
  "multipack_total_base_qty",
  "valid_from",
  "valid_to",
  "is_active_today",
  "is_future",
  "unit_price_value",
  "unit_price_unit",
  "image_url",
  "candidate_image_url",
  "approved_image_key",
  "suggested_image_key",
  "image_key",
  "candidate_image_key",
  "primary_image_asset_id",
  "display_image_source_type",
  "image_admin_approved",
  "image_shadow_disabled",
  "image_shadow_review_status",
  "source_table",
  "source_type",
  "review_status",
  "review_reason",
].join(",");

function asRows(data: unknown): OfferRow[] {
  if (!Array.isArray(data)) return [];
  return data.map((row) => {
    const record = row as Record<string, unknown>;
    return {
      ...record,
      id: normalizeDatabaseOfferId(record.id),
    } as unknown as OfferRow;
  });
}

/**
 * Autoritativní filtr před renderem. Různé nabídky stejného obchodu zachová;
 * odstraní jen opakovaný databázový řádek se stejným id.
 */
export function selectSameProductOffersForDetail(
  currentOffer: OfferRow,
  candidates: OfferRow[],
  todayYmd: string,
): OfferRow[] {
  const publicRows = filterOffersForPublicSearch(
    candidates as unknown as Record<string, unknown>[],
  ) as OfferRow[];
  const seen = new Set<string>([String(currentOffer.id)]);

  return publicRows.filter((candidate) => {
    const id = String(candidate.id);
    if (seen.has(id)) return false;
    if (!hasSameProductIdentity(currentOffer, candidate)) return false;
    if (!hasSameComparablePackage(currentOffer, candidate)) return false;

    const guard = guardUserFacingOffer(
      candidate,
      todayYmd,
      getOfferPipelineMode(),
    );
    if (!guard.ok) return false;

    const price = resolveOfferPrice(candidate, "comparison", todayYmd);
    if (
      price.effectivePrice == null ||
      price.blockedReasons.includes("price_public_blocked") ||
      price.blockedReasons.includes("critical_price_anomaly") ||
      price.blockedReasons.includes("no_valid_price")
    ) {
      return false;
    }

    seen.add(id);
    return true;
  });
}

function textOrNull(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text === "" ? null : text;
}

function familyQueryPrefix(value: string): string | null {
  const normalized = normalizedProductFamilyKey(value);
  const firstToken = normalized.match(/[a-z0-9]+/i)?.[0];
  return firstToken && firstToken.length >= 3 ? firstToken : null;
}

/**
 * Načte jen kandidáty se stejnou produktovou identitou. Kategorie se záměrně
 * nepoužívá jako zdroj kandidátů. Dotazy vybírají jen sloupce potřebné pro
 * validaci, ceny, balení a obrázek místo drahého select("*").
 */
export async function fetchSameProductOffersForDetail(
  offer: OfferRow,
  todayYmd = todayYmdInPrague(),
): Promise<OfferRow[]> {
  if (!isSupabaseEnvComplete()) return [];

  const familyKey = textOrNull(offer.product_family_key);
  const familyPrefix = familyKey ? familyQueryPrefix(familyKey) : null;
  const fallbackName = textOrNull(offer.normalized_name);
  if (!familyKey && !fallbackName) return [];

  const supabase = createPublicSupabaseClient();
  const candidates = new Map<string, OfferRow>();
  const candidateLimit = 50;
  const addRows = (rows: unknown) => {
    for (const row of asRows(rows)) candidates.set(String(row.id), row);
  };

  try {
    if (familyKey) {
      const { data, error } = await supabase
        .from("offers_visible")
        .select(SAME_PRODUCT_SELECT)
        .eq("product_family_key", familyKey)
        .neq("id", offer.id)
        .order("valid_from", { ascending: false })
        .limit(candidateLimit);
      if (!error) addRows(data);
    }

    // Prefix fallback spouštíme jen když přesná rodina nedala rozumný výsledek.
    if (familyPrefix && candidates.size < 8) {
      const { data, error } = await supabase
        .from("offers_visible")
        .select(SAME_PRODUCT_SELECT)
        .ilike("product_family_key", `${familyPrefix}%`)
        .neq("id", offer.id)
        .order("valid_from", { ascending: false })
        .limit(candidateLimit);
      if (!error) addRows(data);
    }

    // Název je až poslední fallback pro legacy řádky bez family key.
    if (fallbackName && candidates.size < 8) {
      const { data, error } = await supabase
        .from("offers_visible")
        .select(SAME_PRODUCT_SELECT)
        .eq("normalized_name", fallbackName)
        .neq("id", offer.id)
        .order("valid_from", { ascending: false })
        .limit(candidateLimit);
      if (!error) addRows(data);
    }
  } catch {
    return [];
  }

  return enrichOffersWithCardImageUrls(
    selectSameProductOffersForDetail(offer, [...candidates.values()], todayYmd),
  );
}
