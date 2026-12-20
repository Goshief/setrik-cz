// Match whole product names, not stems of flavour adjectives.
// Keep the original title and pack intact for price comparisons.
const bakery = "pekarna_cukrarna";
const rules: [RegExp,string,string][] = [
  [/\bvanock[ay]\b/,bakery,"vanocka.webp"],
  [/\bstola\b/,bakery,"stola.webp"],
  [/\bkoblih(?:a|y|u)\b/,bakery,"kobliha.webp"],
  [/\bdonut(?:y|s)?\b/,bakery,"donut.webp"],
  [/\bpernicky\b/,bakery,"pernicky.webp"],
  [/\bmakovy zavin\b|\bzavin s makem\b/,bakery,"makovy-zavin.webp"],
  [/\bmistr zrna\b/,bakery,"vicezrnny-chleb.webp"],
  [/\bdynova kostka\b/,bakery,"dynova-kostka.webp"],
  [/\b(zavin|chleb|chleba|rohlik|rohliky|houska|housky|croissant|bageta|kolac|kolace|dort|pecivo)\b/,bakery,"bakery.webp"],
  [/\b(susenky|susenka|oplatky|musli|testoviny|ryze|arasidove maslo)\b/,"trvanlive","pantry.webp"],
  [/\b(jogurt|jogurty|syr|syry|tvaroh|kefir)\b/,"mlecne_chlazene","dairy.webp"],
  [/\b(zmrzlina|nanuk|nanuky)\b/,"mrazene","frozen.svg"],
  [/\b(dzus|limonada|napoj|mineralka)\b/,"napoje","drinks.svg"],
  [/\b(praci gel|praci prasek|prostredek na nadobi|avivaz)\b/,"drogerie","household.svg"],
];

export function productKind(title?: string | null) {
  const name = (title ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9]+/g," ").trim();
  if (/\b(krmivo|granule|pro psy|pro kocky|forma|formy|smes na|napln do|prichut do)\b/.test(name)) return null;
  const head = name.split(/\b(?:s prichuti|s naplni|plneny|plnena|plnene|na pripravu)\b/)[0];
  let first = Infinity;
  let match: {categoryId:string; image:string} | null = null;
  for (const [pattern, categoryId, file] of rules) {
    const pos = head.search(pattern);
    if (pos >= 0 && pos < first) {
      first = pos;
      match = {categoryId, image:"/category-images/" + file};
    }
  }
  return match;
}
