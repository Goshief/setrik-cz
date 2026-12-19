import { PUBLIC_RETAIL_CATEGORIES, publicRetailCategoryForOffer } from "@/domain/offers/publicRetailTaxonomy";
import type { OfferRow } from "@/lib/offerDisplay";
import { resolveOfferImageDecision } from "@/lib/offerImageTrust";

type ComparisonCandidate = {
  offers: OfferRow[];
  firstIndex: number;
  storeCount: number;
  trustedImageCount: number;
  isBanana: boolean;
};

function normalizedText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function comparisonName(offer: OfferRow): string {
  return normalizedText(offer.normalized_name || offer.extracted_name);
}

function hasTrustedImage(offer: OfferRow): boolean {
  return offer.card_image_reason !== undefined
    ? offer.card_image_url != null
    : resolveOfferImageDecision(offer).displayUrl != null;
}

function candidateIsBetter(
  candidate: ComparisonCandidate,
  current: ComparisonCandidate | null,
): boolean {
  if (!current) return true;
  if (candidate.isBanana !== current.isBanana) return candidate.isBanana;
  if (candidate.storeCount !== current.storeCount) {
    return candidate.storeCount > current.storeCount;
  }
  if (candidate.trustedImageCount !== current.trustedImageCount) {
    return candidate.trustedImageCount > current.trustedImageCount;
  }
  if (candidate.offers.length !== current.offers.length) {
    return candidate.offers.length > current.offers.length;
  }
  return candidate.firstIndex < current.firstIndex;
}

/**
 * Posune dopředu jednu skutečnou sadu stejného pojmenovaného produktu alespoň
 * ze tří obchodů. Celou širokou comparable_group_key nepovažuje za totožný
 * výrobek a nevytváří žádná demonstrační data.
 */
function highlightComparison(offers: OfferRow[]): OfferRow[] {
  const candidates = new Map<
    string,
    { offers: OfferRow[]; firstIndex: number }
  >();

  offers.forEach((offer, index) => {
    const comparableGroup = normalizedText(offer.comparable_group_key);
    const name = comparisonName(offer);
    const store = normalizedText(offer.store_id);
    if (!comparableGroup || !name || !store) return;
    const key = `${comparableGroup}\u0000${name}`;
    const current = candidates.get(key);
    if (current) current.offers.push(offer);
    else candidates.set(key, { offers: [offer], firstIndex: index });
  });

  let selected: ComparisonCandidate | null = null;
  for (const candidate of candidates.values()) {
    const stores = new Set(
      candidate.offers.map((offer) => normalizedText(offer.store_id)),
    );
    if (stores.size < 3) continue;
    const item: ComparisonCandidate = {
      offers: candidate.offers,
      firstIndex: candidate.firstIndex,
      storeCount: stores.size,
      trustedImageCount: candidate.offers.filter(
        hasTrustedImage,
      ).length,
      isBanana: /(^|\s)banan(?:y|u|em|e)?(\s|$)/.test(
        comparisonName(candidate.offers[0]!),
      ),
    };
    if (candidateIsBetter(item, selected)) selected = item;
  }

  if (!selected) return offers;

  const selectedIds = new Set(selected.offers.map((offer) => String(offer.id)));
  const highlighted = [...selected.offers].sort((a, b) => {
    const aHasImage = hasTrustedImage(a);
    const bHasImage = hasTrustedImage(b);
    return Number(bHasImage) - Number(aHasImage);
  });
  return [
    ...highlighted,
    ...offers.filter((offer) => !selectedIds.has(String(offer.id))),
  ];
}

const groceryIds = new Set<string>([
  "ovoce_zelenina", "pekarna_cukrarna", "mlecne_chlazene", "maso_ryby",
  "uzeniny_lahudky", "trvanlive", "napoje", "mrazene", "hotova_jidla",
]);

function priority(offer: OfferRow): number {
  const category = normalizedText(offer.category);
  const explicit = PUBLIC_RETAIL_CATEGORIES.find(c => c.id === category || normalizedText(c.label) === category);
  if (/^potraviny\b/.test(category)) return 0;
  const name = comparisonName(offer);
  if (!explicit && /\bparkside\b/.test(name)) return 2;
  const id = explicit?.id ?? publicRetailCategoryForOffer(offer)?.id;
  if (id === "drogerie") return 1;
  if (id && groceryIds.has(id)) return 0;
  if (!id && /\b(vejce|eidam|gouda|pistacie|pecivo)\b/.test(name)) return 0;
  return 2;
}

export function prioritizeHomepageOffers(offers: OfferRow[]): OfferRow[] {
  const groups: OfferRow[][] = [[], [], []];
  for (const offer of offers) groups[priority(offer)].push(offer);
  return groups.flatMap(highlightComparison);
}
