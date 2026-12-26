import { productKind } from "@/domain/offers/productKind";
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

// Exclude tools, appliances, home hardware and apparel before counting or paging.
export function hiddenRetailOffer(offer: OfferRow): boolean {
  const name=normalizedText([offer.brand,offer.extracted_name,offer.normalized_name].join(" "));
  return /\b(parkside|icepeak|esmara|silvercrest|livarno|crivit|wd[- ]?40|naradi|vrtack\w*|sroubovak\w*|brusk\w*|vrtaci|hmozdin\w*|pila|kladivo|lyzarsk\w*|kalhoty|bundy|bunda|ponozky|obuv|tricko|mikina|sportovni rukavice|panev|hrnec|vaflovac|horkovzdusna friteza)\b/.test(name);
}

function priority(offer: OfferRow): number {
  const title = normalizedText(offer.extracted_name);
  if (/\b(krmivo|granule|pro psy|pro kocky|pro kocku|pro psa|purina)\b/.test(title)) return 2;
  if (/\b(sampon|deo(?:sprej|dorant)|zubni pasta|sprchovy gel|kapesnicky|toaletni papir|avivaz|mydlo|pleny|praci (?:gel|prasek|kapsle)|cistic|tablety do mycky)\b/.test(title)) return 1;
  const kind = productKind(offer.extracted_name);
  if (kind && groceryIds.has(kind.categoryId)) return 0;
  if (kind?.categoryId === "drogerie") return 1;
  const name = normalizedText([offer.extracted_name,offer.normalized_name].join(" "));
  if (/\b(odkolek|dynova kostka|kapr|kruta|humr|morsky vlk|stola|pernick\w*|koblih\w*|donut\w*|vanock\w*|makovy zavin|makovy suk|losos|candat|pstruh|treska|tunak|krevety|ustrice|vepro\w*|kureci|kruti|hovezi|teleci)\b/.test(name) && !/\b(krmivo|granule|pro psy|pro kocky)\b/.test(name)) return 0;
  const category = normalizedText(offer.category);
  const explicit = PUBLIC_RETAIL_CATEGORIES.find(c => c.id === category || normalizedText(c.label) === category);
  if (/^potraviny\b/.test(category)) return 0;
  if (!explicit && /\b(pernick\w*|stola|marcipan\w*|pralink\w*|cukrovi|oplatk\w*|vanock\w*|bonboniera)\b/.test(name)) return 0;
  const id = explicit?.id ?? publicRetailCategoryForOffer(offer)?.id;
  if (id === "drogerie" || id === "kosmetika") return 1;
  if (!explicit && (!id || groceryIds.has(id)) && (
    /\b(petrzel|boruvky|jahody|maliny|svestka|klikva|brusinka|houby|hriby|lesnich hub|spenatovy protlak|rozinky|arasidy|mandle|kesu)\b/.test(title) ||
    /\b(cheddar|cheese|gervais|mascarpone|ricotta|slehacka|gruyere|raclette|limburger|lucina|vesela krava|pomazankove|motanicka|kure|chicken|tresky|krkovice|sadlo|karbanatek|mortadella|porchetta|fuetec|antipasti|pomazanka)\b/.test(title) ||
    /\b(jidlo|polevkova|omacka|kase|povidla|med|popcorn|krupky|spagety|testo|drozdi|vafle|koblizek|rakvicky|dezert|plombir|sorbet|ferrero|pringles|lay.s|dr\. oetker|mccain|emco|tycinky)\b/.test(title) ||
    /\b(tonic|fuzetea|sirup|kofola|mattoni|waterrr|semtex|robby bubble|vina|vino|palenka|lihovina|svarak|stara myslivecka|bozkov|becherovka|jameson|johnnie walker|templarske sklepy|maison castel)\b/.test(title)
  )) return 0;
  if (id && groceryIds.has(id)) return 0;
  if (!id && /\b(vejce|eidam|gouda|pistacie|pecivo)\b/.test(name)) return 0;
  return 2;
}


export function categoryGroups(offers: OfferRow[], includeHidden = false): OfferRow[][] {
  const groups: OfferRow[][] = [[], [], []];
  for (const offer of offers) if (includeHidden || !hiddenRetailOffer(offer)) groups[priority(offer)].push(offer);
  return groups;
}
