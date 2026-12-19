import { PUBLIC_RETAIL_CATEGORIES, publicRetailCategoryForOffer } from "@/domain/offers/publicRetailTaxonomy";
import type { OfferRow } from "@/lib/offerDisplay";
function normalizedText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const groceryIds = new Set<string>([
  "ovoce_zelenina", "pekarna_cukrarna", "mlecne_chlazene", "maso_ryby",
  "uzeniny_lahudky", "trvanlive", "napoje", "mrazene", "hotova_jidla",
]);

function priority(offer: OfferRow): number {
  const name = normalizedText([offer.extracted_name,offer.normalized_name].join(" "));
  if (/\b(parkside|icepeak|lyzarsk\w*|naradi|vrtack\w*|sroubovak\w*|brusk\w*|kalhoty|bundy|bunda|ponozky|obuv|tricko|mikina|sportovni rukavice)\b/.test(name)) return 2;
  const category = normalizedText(offer.category);
  const explicit = PUBLIC_RETAIL_CATEGORIES.find(c => c.id === category || normalizedText(c.label) === category);
  if (/^potraviny\b/.test(category)) return 0;
  if (!explicit && /\b(pernick\w*|stola|marcipan\w*|pralink\w*|cukrovi|oplatk\w*|vanock\w*|bonboniera)\b/.test(name)) return 0;
  const id = explicit?.id ?? publicRetailCategoryForOffer(offer)?.id;
  if (id === "drogerie") return 1;
  if (id && groceryIds.has(id)) return 0;
  if (!id && /\b(vejce|eidam|gouda|pistacie|pecivo)\b/.test(name)) return 0;
  return 2;
}


export function categoryGroups(offers: OfferRow[]): OfferRow[][] {
  const groups: OfferRow[][] = [[], [], []];
  for (const offer of offers) groups[priority(offer)].push(offer);
  return groups;
}
