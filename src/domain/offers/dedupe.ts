import { parseOfferDateYmd, type OfferRow } from "@/lib/offerDisplay";
import { buildDedupeIdentityKey, canonicalProductKeyForOffer } from "./normalizeName";

export type DedupeResult = {
  merged: OfferRow[];
  /** Počet odstraněných duplicit (identické klíče). */
  duplicateDropped: number;
  /** Skupiny „podobných“ s různým klíčem (pro vysvětlení v UI / QA). */
  nearDuplicateHints: Array<{
    keyA: string;
    keyB: string;
    reason: string;
  }>;
};

export type DedupeOptions = {
  /** Diagnostický O(n²) scan není potřeba v běžném user-facing feedu. */
  includeNearDuplicateHints?: boolean;
};

function priceKey(offer: OfferRow): string {
  const v = offer.price_total;
  if (v == null) return "";
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return "";
  return n.toFixed(4);
}

const promoKey = (o: OfferRow) => String(o.promo_type ?? "").trim().toLowerCase();

const validityKey = (o: OfferRow) =>
  `${parseOfferDateYmd(o.valid_from) ?? ""}|${parseOfferDateYmd(o.valid_to) ?? "∞"}`;

/**
 * Identita pro sloučení: produkt + obchod + promo + platnost + cena.
 * (viz zadání — sjednocení podle normalizovaného produktu.)
 */
export function offerIdentityKey(offer: OfferRow): string {
  const product = canonicalProductKeyForOffer(offer);
  const store = String(offer.store_id ?? "");
  return [
    product,
    store,
    promoKey(offer),
    validityKey(offer),
    priceKey(offer),
  ].join("::");
}

/**
 * Sloučí identické nabídky; ponechá první výskyt (stabilní řazení vstupu).
 */
export function dedupeOffers(
  offers: OfferRow[],
  options: DedupeOptions = {},
): DedupeResult {
  const seen = new Map<string, OfferRow>();
  let duplicateDropped = 0;

  for (const o of offers) {
    const k = offerIdentityKey(o);
    if (seen.has(k)) {
      duplicateDropped += 1;
      continue;
    }
    seen.set(k, o);
  }

  const merged = [...seen.values()];
  const nearDuplicateHints: DedupeResult["nearDuplicateHints"] = [];

  if (options.includeNearDuplicateHints === false) {
    return { merged, duplicateDropped, nearDuplicateHints };
  }

  const keys = merged.map((o) => ({
    id: offerIdentityKey(o),
    soft: buildDedupeIdentityKey(o),
  }));

  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i]!;
      const b = keys[j]!;
      if (a.id === b.id) continue;
      if (a.soft === b.soft) {
        nearDuplicateHints.push({
          keyA: a.id,
          keyB: b.id,
          reason:
            "Stejný produkt + obchod + promo + platnost, ale rozlišuje se cena nebo doplnění v názvu.",
        });
      }
    }
  }

  return { merged, duplicateDropped, nearDuplicateHints };
}
