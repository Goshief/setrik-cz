import type { OfferRow } from "@/lib/offerDisplay";

export const PUBLIC_RETAIL_CATEGORIES = [
  { id: "ovoce_zelenina", label: "Ovoce a zelenina", test: /ovoce|zelenin|jabl|banan|hru[sš]|pomeran|citron|mandar|hrozn|raj[cč]|paprik|okurk|brambor|cibul|mrkev|cesnek|brokolic|salat|avokad/i },
  { id: "pekarna_cukrarna", label: "Pekárna a cukrárna", test: /pe[cč]iv|chleb|rohlik|housk|baget|kaiser|toast|croissant|dort|zakusek|cukrarn|susenk|pi[sš]kot/i },
  { id: "mlecne_chlazene", label: "Mléčné a chlazené", test: /ml[eé]k|jogurt|syr|maslo|smetan|kefir|tvaroh|mozzarell|cottage|pudink/i },
  { id: "maso_ryby", label: "Maso a ryby", test: /maso|ku[rř]ec|vep[rř]|hov[eě]z|steak|ryb|losos|tu[nň]ak/i },
  { id: "uzeniny_lahudky", label: "Uzeniny a lahůdky", test: /uzen|[sš]unk|sal[aá]m|slanina|p[aá]rek|klob[aá]s|pa[sš]tik|lah[uů]dk|debrec|gothaj/i },
  { id: "trvanlive", label: "Trvanlivé potraviny", test: /trvanliv|r[yý][zž]|t[eě]stovin|penne|mouka|cukr|olej|ke[cč]up|ho[rř][cč]ic|majon[eé]z|fazol|kuku[rř]ic|vlo[cč]k|m[uü]sli|nutella|strouhank|s[uů]l/i },
  { id: "napoje", label: "Nápoje", test: /n[aá]poj|voda|mineral|limon|cola|pepsi|d[zž]us|k[aá]v|[cč]aj/i },
  { id: "alkohol", label: "Alkohol", test: /v[ií]no|pivo|sekt|prosecco|rum|vodka|whisk|lik[eé]r|alkohol/i },
  { id: "mrazene", label: "Mražené potraviny", test: /mra[zž]|zmrzlin|hranol|ryb[ií] prst/i },
  { id: "hotova_jidla", label: "Hotová jídla", test: /hotov[aá] j[ií]dl|pizza|sendvi[cč]|wrap|bageta pln[eě]n|ready meal/i },
  { id: "drogerie", label: "Drogerie", test: /droger|prac[ií]|aviv[aá][zž]|[cč]isti[cč]|toalet|pap[ií]r|ubrousk|jar|persil|ariel/i },
  { id: "kosmetika", label: "Kosmetika", test: /kosmetik|[sš]ampon|sprch|deodor|kr[eé]m|zubn[ií]|pasta|m[yý]dlo/i },
  { id: "dite", label: "Dítě", test: /d[ií]t[eě]|d[eě]tsk|plenk|p[rř][ií]krm|kojeneck/i },
  { id: "zvirata", label: "Zvířata", test: /zv[ií][rř]at|pes|ko[cč]k|granul|krmivo|kapsi[cč]k/i },
  { id: "domacnost_zahrada", label: "Domácnost a zahrada", test: /dom[aá]cnost|zahrad|bater|sv[ií][cč]k|alobal|f[oó]li|n[aá]dob/i },
  { id: "zdravi", label: "Zdraví a životní styl", test: /zdrav[ií]|protein|vitam[ií]n|fitness|bezlepk|bez lakt[oó]z/i },
] as const;

export type PublicRetailCategoryId = (typeof PUBLIC_RETAIL_CATEGORIES)[number]["id"];

export function publicRetailCategoryById(id: string) {
  return PUBLIC_RETAIL_CATEGORIES.find((category) => category.id === id) ?? null;
}

export function publicRetailCategoryForOffer(offer: OfferRow) {
  const haystack = [
    offer.category,
    offer.extracted_name,
    offer.normalized_name,
    offer.normalized_name_canonical,
    offer.product_family_key,
  ]
    .filter(Boolean)
    .join(" ");
  return PUBLIC_RETAIL_CATEGORIES.find((category) => category.test.test(haystack)) ?? null;
}

export function offerMatchesPublicRetailCategory(offer: OfferRow, id: string): boolean {
  const category = publicRetailCategoryById(id);
  if (!category) return false;
  const haystack = [
    offer.category,
    offer.extracted_name,
    offer.normalized_name,
    offer.normalized_name_canonical,
    offer.product_family_key,
  ]
    .filter(Boolean)
    .join(" ");
  return category.test.test(haystack);
}
