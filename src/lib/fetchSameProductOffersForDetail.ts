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
 * nepoužívá jako zdroj kandidátů.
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
  const candidates: OfferRow[] = [];
  const candidateLimit = 80;

  try {
    if (familyKey) {
      const { data, error } = await supabase
        .from("offers_visible")
        .select("*")
        .eq("product_family_key", familyKey)
        .neq("id", offer.id)
        .order("valid_from", { ascending: false })
        .limit(candidateLimit);
      if (!error) candidates.push(...asRows(data));
    }

    // Starší importy zapisovaly stejnou rodinu v několika formátech. Prefix
    // pouze rozšíří kandidátní množinu; o zařazení vždy rozhodne přesná
    // kanonická rodina a shodné strukturované balení v lokálním filtru.
    if (familyPrefix) {
      const { data, error } = await supabase
        .from("offers_visible")
        .select("*")
        .ilike("product_family_key", `${familyPrefix}%`)
        .neq("id", offer.id)
        .order("valid_from", { ascending: false })
        .limit(candidateLimit);
      if (!error) candidates.push(...asRows(data));
    }

    // Historické řádky bez family key lze přibrat pouze přes přesně stejný
    // normalizovaný název; následný filtr navíc vyžaduje stejné balení.
    if (fallbackName) {
      const { data, error } = await supabase
        .from("offers_visible")
        .select("*")
        .eq("normalized_name", fallbackName)
        .neq("id", offer.id)
        .order("valid_from", { ascending: false })
        .limit(candidateLimit);
      if (!error) candidates.push(...asRows(data));
    }
  } catch {
    return [];
  }

  return enrichOffersWithCardImageUrls(
    selectSameProductOffersForDetail(offer, candidates, todayYmd),
  );
}
