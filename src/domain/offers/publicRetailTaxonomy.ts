import { productKind } from "./productKind";
import type { OfferRow } from "@/lib/offerDisplay";

export type PublicRetailSubcategory = {
  id: string;
  label: string;
  test: RegExp;
};

export type PublicRetailCategory = {
  id: string;
  label: string;
  test: RegExp;
  subcategories: readonly PublicRetailSubcategory[];
};

export const PUBLIC_RETAIL_CATEGORIES = [
  {
    id: "ovoce_zelenina",
    label: "Ovoce a zelenina",
    test: /ovoce|zelenin|jabl|banan|hru[sš]|pomeran|citron|mandar|hrozn|raj[cč]|paprik|okurk|brambor|cibul|mrkev|cesnek|brokolic|salat|avokad/i,
    subcategories: [
      { id: "ovoce", label: "Ovoce", test: /ovoce|jabl|banan|hru[sš]|pomeran|citron|mandar|hrozn|avokad/i },
      { id: "zelenina", label: "Zelenina", test: /zelenin|raj[cč]|paprik|okurk|brambor|cibul|mrkev|cesnek|brokolic|salat/i },
    ],
  },
  {
    id: "pekarna_cukrarna",
    label: "Pekárna a cukrárna",
    test: /pe[cč]iv|chleb|rohlik|housk|baget|kaiser|toast|croissant|dort|zakusek|cukrarn|susenk|pi[sš]kot/i,
    subcategories: [
      { id: "chleb_pecivo", label: "Chléb a běžné pečivo", test: /chleb|rohlik|housk|kaiser|pe[cč]iv/i },
      { id: "sladke_pecivo", label: "Sladké pečivo", test: /croissant|dort|zakusek|cukrarn|susenk|pi[sš]kot/i },
    ],
  },
  {
    id: "mlecne_chlazene",
    label: "Mléčné a chlazené",
    test: /mle[c k]|jogurt|syr|maslo|smetan|kefir|tvaroh|mozzarell|cottage|pudink/i,
    subcategories: [
      { id: "mleko_jogurty", label: "Mléko a jogurty", test: /mle[c k]|jogurt|kefir|pudink/i },
      { id: "syry", label: "Sýry", test: /syr|mozzarell|cottage/i },
      { id: "maslo_smetana", label: "Máslo, tvaroh a smetana", test: /maslo|smetan|tvaroh/i },
    ],
  },
  {
    id: "maso_ryby",
    label: "Maso a ryby",
    test: /maso|ku[rř]ec|vep[rř]|hov[eě]z|steak|ryb|losos|tu[nň]ak/i,
    subcategories: [
      { id: "drubez", label: "Drůbež", test: /ku[rř]ec|kr[uů]t/i },
      { id: "veprove_hovezi", label: "Vepřové a hovězí", test: /vep[rř]|hov[eě]z|steak/i },
      { id: "ryby", label: "Ryby a mořské plody", test: /ryb|losos|tu[nň]ak|krevety/i },
    ],
  },
  {
    id: "uzeniny_lahudky",
    label: "Uzeniny a lahůdky",
    test: /uzen|[sš]unk|sal[aá]m|slanina|p[aá]rek|klob[aá]s|pa[sš]tik|lah[uů]dk|debrec|gothaj/i,
    subcategories: [
      { id: "sunka_salam", label: "Šunky a salámy", test: /[sš]unk|sal[aá]m|debrec|gothaj/i },
      { id: "parky_klobasy", label: "Párky a klobásy", test: /p[aá]rek|klob[aá]s/i },
      { id: "lahudky_pastiky", label: "Lahůdky a paštiky", test: /lah[uů]dk|pa[sš]tik/i },
    ],
  },
  {
    id: "trvanlive",
    label: "Trvanlivé potraviny",
    test: /trvanliv|r[yý][zž]|t[eě]stovin|penne|mouka|cukr|olej|ke[cč]up|ho[rř][cč]ic|majon[eé]z|fazol|kuku[rř]ic|vlo[cč]k|m[uü]sli|nutella|strouhank|s[uů]l|[cč]okol[aá]d|bonbon|sladkost/i,
    subcategories: [
      { id: "prilohy", label: "Rýže a těstoviny", test: /r[yý][zž]|t[eě]stovin|penne/i },
      { id: "peceni", label: "Pečení", test: /mouka|cukr|strouhank|s[uů]l/i },
      { id: "konzervy_omacky", label: "Konzervy a omáčky", test: /ke[cč]up|ho[rř][cč]ic|majon[eé]z|fazol|kuku[rř]ic/i },
      { id: "sladkosti", label: "Sladkosti", test: /[cč]okol[aá]d|bonbon|sladkost/i },
    ],
  },
  {
    id: "napoje",
    label: "Nápoje",
    test: /n[aá]poj|voda|mineral|limon|cola|pepsi|d[zž]us|k[aá]v|[cč]aj|v[ií]no|pivo|sekt|prosecco|rum|vodka|whisk|lik[eé]r|alkohol/i,
    subcategories: [
      { id: "nealkoholicke", label: "Nealkoholické nápoje", test: /voda|mineral|limon|cola|pepsi|d[zž]us/i },
      { id: "kava_caj", label: "Káva a čaj", test: /k[aá]v|[cč]aj/i },
      { id: "alkohol", label: "Alkoholické nápoje", test: /v[ií]no|pivo|sekt|prosecco|rum|vodka|whisk|lik[eé]r|alkohol/i },
    ],
  },
  {
    id: "mrazene",
    label: "Mražené potraviny",
    test: /mra[zž]|zmrzlin|hranol|ryb[ií] prst/i,
    subcategories: [
      { id: "zmrzlina", label: "Zmrzliny", test: /zmrzlin/i },
      { id: "mrazena_jidla", label: "Mražená jídla a přílohy", test: /mra[zž]|hranol|ryb[ií] prst/i },
    ],
  },
  {
    id: "hotova_jidla",
    label: "Hotová jídla",
    test: /hotov[aá] j[ií]dl|pizza|sendvi[cč]|wrap|bageta pln[eě]n|ready meal/i,
    subcategories: [
      { id: "pizza", label: "Pizza", test: /pizza/i },
      { id: "sendvice_bagety", label: "Sendviče a bagety", test: /sendvi[cč]|wrap|bageta pln[eě]n/i },
      { id: "ostatni_hotova", label: "Ostatní hotová jídla", test: /hotov[aá] j[ií]dl|ready meal/i },
    ],
  },
  {
    id: "drogerie",
    label: "Drogerie",
    test: /droger|prac[ií]|aviv[aá][zž]|[cč]isti[cč]|toalet|pap[ií]r|ubrousk|jar|persil|ariel/i,
    subcategories: [
      { id: "prani", label: "Praní", test: /prac[ií]|aviv[aá][zž]|persil|ariel/i },
      { id: "uklid", label: "Úklid", test: /[cč]isti[cč]|jar/i },
      { id: "papir", label: "Papírové zboží", test: /toalet|pap[ií]r|ubrousk/i },
    ],
  },
  {
    id: "kosmetika",
    label: "Kosmetika",
    test: /kosmetik|[sš]ampon|sprch|deodor|kr[eé]m|zubn[ií]|pasta|m[yý]dlo/i,
    subcategories: [
      { id: "vlasy_telo", label: "Vlasy a tělo", test: /[sš]ampon|sprch|deodor|m[yý]dlo/i },
      { id: "plet", label: "Péče o pleť", test: /kr[eé]m|kosmetik/i },
      { id: "ustni_hygiena", label: "Ústní hygiena", test: /zubn[ií]|pasta/i },
    ],
  },
  {
    id: "dite",
    label: "Dítě",
    test: /d[ií]t[eě]|d[eě]tsk|plenk|p[rř][ií]krm|kojeneck/i,
    subcategories: [
      { id: "pleny", label: "Pleny a přebalování", test: /plenk/i },
      { id: "detska_vyziva", label: "Dětská výživa", test: /p[rř][ií]krm|kojeneck|d[eě]tsk.*v[yý][zž]iv/i },
    ],
  },
  {
    id: "zvirata",
    label: "Zvířata",
    test: /zv[ií][rř]at|pes|ko[cč]k|granul|krmivo|kapsi[cč]k/i,
    subcategories: [
      { id: "psi", label: "Pro psy", test: /pes|ps[ií]|granul.*pes/i },
      { id: "kocky", label: "Pro kočky", test: /ko[cč]k|kapsi[cč]k/i },
      { id: "ostatni_zvirata", label: "Ostatní zvířata", test: /zv[ií][rř]at|krmivo/i },
    ],
  },
  {
    id: "domacnost_zahrada",
    label: "Domácnost a zahrada",
    test: /dom[aá]cnost|zahrad|bater|sv[ií][cč]k|alobal|f[oó]li|n[aá]dob/i,
    subcategories: [
      { id: "kuchyne", label: "Kuchyně", test: /alobal|f[oó]li|n[aá]dob/i },
      { id: "vybaveni", label: "Vybavení domácnosti", test: /dom[aá]cnost|bater|sv[ií][cč]k/i },
      { id: "zahrada", label: "Zahrada", test: /zahrad/i },
    ],
  },
  {
    id: "zdravi",
    label: "Zdraví a životní styl",
    test: /zdrav[ií]|protein|fitness|bezlepk|bez lakt[oó]z|sportovn[ií] v[yý][zž]iv/i,
    subcategories: [
      { id: "specialni_vyziva", label: "Speciální výživa", test: /bezlepk|bez lakt[oó]z/i },
      { id: "fitness", label: "Fitness a sportovní výživa", test: /protein|fitness|sportovn[ií] v[yý][zž]iv/i },
    ],
  },
  {
    id: "lekarna",
    label: "Lékárna",
    test: /l[eé]k[aá]rn|l[eé]k|paralen|ibalgin|vitam[ií]n|dopln[eě]k stravy|zdravotnick/i,
    subcategories: [
      { id: "leky", label: "Léky", test: /l[eé]k|paralen|ibalgin/i },
      { id: "vitaminy_doplnky", label: "Vitamíny a doplňky", test: /vitam[ií]n|dopln[eě]k stravy/i },
      { id: "zdravotnicke_potreby", label: "Zdravotnické potřeby", test: /zdravotnick/i },
    ],
  },
] as const satisfies readonly PublicRetailCategory[];

export type PublicRetailCategoryId = (typeof PUBLIC_RETAIL_CATEGORIES)[number]["id"];

function normalizeTaxonomyText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("cs-CZ");
}

function offerHaystack(offer: OfferRow): string {
  return [
    offer.category,
    offer.subcategory,
    offer.extracted_name,
    offer.normalized_name,
    offer.normalized_name_canonical,
    offer.product_family_key,
  ]
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("cs-CZ");
}

export function publicRetailCategoryById(id: string) {
  if (id === "alkohol") {
    return PUBLIC_RETAIL_CATEGORIES.find((category) => category.id === "napoje") ?? null;
  }
  return PUBLIC_RETAIL_CATEGORIES.find((category) => category.id === id) ?? null;
}

export function publicRetailSubcategoryById(categoryId: string, subcategoryId: string) {
  const category = publicRetailCategoryById(categoryId);
  return category?.subcategories.find((subcategory) => subcategory.id === subcategoryId) ?? null;
}

export function publicRetailCategoryForOffer(offer: OfferRow) {
  const kind = productKind(offer.extracted_name);
  if (kind) return publicRetailCategoryById(kind.categoryId);
  const sourceCategory = normalizeTaxonomyText(offer.category);
  const explicit = sourceCategory
    ? PUBLIC_RETAIL_CATEGORIES.find((category) => category.test.test(sourceCategory))
    : null;
  if (explicit) return explicit;

  const haystack = offerHaystack(offer);
  return PUBLIC_RETAIL_CATEGORIES.find((category) => category.test.test(haystack)) ?? null;
}

export function publicRetailSubcategoryForOffer(offer: OfferRow, categoryId: string) {
  const category = publicRetailCategoryById(categoryId);
  if (!category) return null;
  const haystack = offerHaystack(offer);
  return category.subcategories.find((subcategory) => subcategory.test.test(haystack)) ?? null;
}

export function offerMatchesPublicRetailCategory(offer: OfferRow, id: string): boolean {
  const requested = publicRetailCategoryById(id);
  const assigned = publicRetailCategoryForOffer(offer);
  return requested != null && assigned?.id === requested.id;
}

export function offerMatchesPublicRetailSubcategory(
  offer: OfferRow,
  categoryId: string,
  subcategoryId: string,
): boolean {
  const subcategory = publicRetailSubcategoryById(categoryId, subcategoryId);
  return subcategory ? subcategory.test.test(offerHaystack(offer)) : false;
}
