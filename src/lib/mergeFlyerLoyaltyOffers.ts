import { isUsableOfferImageKey, type OfferRow } from "@/lib/offerDisplay";
import { canonicalProductKeyForOffer } from "@/domain/offers/normalizeName";

function isHttpsUrl(s: string): boolean {
  return /^https?:\/\//i.test(String(s).trim());
}

/**
 * Ořez z letáku (`image_url`) je často jen na řádku `flyer`; při sloučení s věrnostním řádkem
 * ho přeneseme, aby karta neukazovala jen generický klíč z Storage.
 */
function mergeLeafletImagesFromFlyers(
  loyalty: OfferRow,
  flyers: OfferRow[],
): OfferRow {
  if (!flyers.length) return loyalty;
  let out = loyalty;
  for (const f of flyers) {
    const lImg = String(out.image_url ?? "").trim();
    const fImg = String(f.image_url ?? "").trim();
    if ((!lImg || !isHttpsUrl(lImg)) && fImg && isHttpsUrl(fImg)) {
      out = { ...out, image_url: fImg };
    }
    const lCand = String(out.candidate_image_url ?? "").trim();
    const fCand = String(f.candidate_image_url ?? "").trim();
    if ((!lCand || !isHttpsUrl(lCand)) && fCand && isHttpsUrl(fCand)) {
      out = { ...out, candidate_image_url: fCand };
    }
  }

  const keyFields = [
    "image_key",
    "candidate_image_key",
    "approved_image_key",
    "suggested_image_key",
  ] as const;
  for (const field of keyFields) {
    const lv = out[field];
    if (isUsableOfferImageKey(lv ?? null)) continue;
    for (const f of flyers) {
      const fv = f[field];
      if (isUsableOfferImageKey(fv ?? null)) {
        out = { ...out, [field]: fv };
        break;
      }
    }
  }

  return out;
}

/**
 * Když u stejného produktu v obchodě existuje řádek `flyer` i `loyalty_card`,
 * pro přehled ponecháme jen **loyalty** řádek — má referenční cenu a cenu s kartou
 * (úspora 107 → 94 Kč). Letákový řádek jen duplikuje vyšší „hlavní“ cenu bez přidané hodnoty.
 */
export function preferLoyaltyRowWhenFlyerPairExists(
  offers: OfferRow[],
): OfferRow[] {
  const groups = new Map<string, OfferRow[]>();
  for (const o of offers) {
    const k = `${String(o.store_id ?? "")}::${canonicalProductKeyForOffer(o)}`;
    const arr = groups.get(k) ?? [];
    arr.push(o);
    groups.set(k, arr);
  }

  const out: OfferRow[] = [];

  for (const [, rows] of groups) {
    const flyers = rows.filter((r) => String(r.promo_type ?? "").trim() === "flyer");
    const loyalties = rows.filter(
      (r) => String(r.promo_type ?? "").trim() === "loyalty_card",
    );

    if (flyers.length >= 1 && loyalties.length >= 1) {
      for (const l of loyalties) {
        out.push(mergeLeafletImagesFromFlyers(l, flyers));
      }
      continue;
    }

    out.push(...rows);
  }

  return out;
}
