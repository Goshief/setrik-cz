import type { OfferRow } from "@/lib/offerDisplay";
import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import { extractPackSizeFromQuery } from "@/lib/search/queryIntent/packSizeParser";
import { parseSearchIntent } from "@/lib/search/queryIntent/parseSearchIntent";
import { normalizeSearchQuery } from "@/lib/search/queryIntent/normalizeSearchQuery";
import { searchConfidenceScore } from "@/lib/search/queryIntent/searchConfidence";
import type { SearchIntent } from "@/lib/search/queryIntent/parseSearchIntent";

function canonicalSearchKey(o: OfferRow): string {
  const pf = o.product_family_key ? String(o.product_family_key).trim() : "";
  if (pf) return `pf:${pf}`;
  const cg = o.comparable_group_key ? String(o.comparable_group_key).trim() : "";
  if (cg) return `cg:${cg}`;
  const dc = o.duplicate_candidate_key ? String(o.duplicate_candidate_key).trim() : "";
  if (dc) return `dc:${dc}`;
  return `id:${String(o.id)}`;
}

function textScore(offer: OfferRow, intent: SearchIntent): number {
  const hay = normalizeSearchQuery(
    [offer.extracted_name, offer.normalized_name, offer.brand, offer.category].filter(Boolean).join(" "),
  );
  let score = 0;
  for (const ent of [...intent.entities, ...intent.brands]) {
    const e = normalizeSearchQuery(ent);
    if (!e || e.length < 2) continue;
    if (hay.includes(e)) score += 28;
  }
  if (intent.categoryIntent) {
    const cat = normalizeSearchQuery(String(offer.category ?? ""));
    const hint = normalizeSearchQuery(intent.categoryIntent);
    if (cat.includes(hint)) score += 16;
  }
  return score;
}

function packBoost(offer: OfferRow, intent: SearchIntent): number {
  if (!intent.packSize?.normalizedValue || !intent.packSize.normalizedUnit) return 0;
  const fromName = extractPackSizeFromQuery(String(offer.extracted_name ?? ""));
  if (
    !fromName?.normalizedValue ||
    !fromName.normalizedUnit ||
    fromName.normalizedUnit !== intent.packSize.normalizedUnit
  ) {
    return 0;
  }
  const want = intent.packSize.normalizedValue;
  const got = fromName.normalizedValue;
  const rel = Math.abs(got - want) / Math.max(want, 1);
  if (rel < 0.08) return 110;
  if (rel < 0.18) return 62;
  if (rel < 0.32) return 28;
  return 0;
}

function promoBoost(offer: OfferRow): number {
  const pt = String(offer.promo_type ?? "").toLowerCase();
  if (pt.includes("sale") || pt.includes("loyalty")) return 14;
  return 0;
}

/**
 * Post-filter above DB `ilike` search: intent parsing, OCR-confidence ordering, canonical dedupe,
 * pack-aware boosts, cheapest-first mode — **never** boosts `editorial_sponsored` (BOD 71).
 */
export function applySearchIntegrityLayer(offers: OfferRow[], rawSearch: string): OfferRow[] {
  const intent = parseSearchIntent(rawSearch);
  if (!intent.normalizedQuery || intent.rawQuery.length < 2) return offers;

  const buckets = new Map<string, OfferRow[]>();
  for (const o of offers) {
    const k = canonicalSearchKey(o);
    buckets.set(k, [...(buckets.get(k) ?? []), o]);
  }

  const deduped: OfferRow[] = [];
  for (const [, group] of buckets) {
    const sorted = [...group].sort((a, b) => {
      const ca = searchConfidenceScore(a);
      const cb = searchConfidenceScore(b);
      if (cb !== ca) return cb - ca;
      const pa = resolveDisplayPriceModel(a).effectivePrice ?? Infinity;
      const pb = resolveDisplayPriceModel(b).effectivePrice ?? Infinity;
      return pa - pb;
    });
    deduped.push(sorted[0]!);
  }

  const scored = deduped.map((offer) => {
    const conf = searchConfidenceScore(offer);
    const pk = packBoost(offer, intent);
    const txt = textScore(offer, intent);
    const pr = intent.promoIntent ? promoBoost(offer) : 0;
    /** Monetization must not reorder search truth — slight isolation penalty vs organic twins. */
    const monetizationIsolation =
      offer.editorial_sponsored === true ? -6 : 0;

    const priceRank = resolveDisplayPriceModel(offer).effectivePrice ?? Infinity;
    const unitRankRaw = offer.unit_price_value;
    const unitRank =
      typeof unitRankRaw === "number" && Number.isFinite(unitRankRaw)
        ? unitRankRaw
        : priceRank;

    return {
      offer,
      conf,
      pk,
      txt,
      pr,
      monetizationIsolation,
      priceRank,
      unitRank,
      relevance:
        txt +
        pk +
        pr +
        conf * 0.42 +
        monetizationIsolation,
    };
  });

  scored.sort((a, b) => {
    if (intent.cheapestIntent) {
      if (a.priceRank !== b.priceRank) return a.priceRank - b.priceRank;
      if (a.unitRank !== b.unitRank) return a.unitRank - b.unitRank;
      if (b.relevance !== a.relevance) return b.relevance - a.relevance;
      return String(a.offer.id).localeCompare(String(b.offer.id), "cs", { numeric: true });
    }

    if (b.relevance !== a.relevance) return b.relevance - a.relevance;
    if (b.conf !== a.conf) return b.conf - a.conf;
    return String(a.offer.id).localeCompare(String(b.offer.id), "cs", { numeric: true });
  });

  return scored.map((row) => row.offer);
}
