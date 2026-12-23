// Ordered, conservative fallback for missing import categories.
// Explicit source categories take precedence. Unknown names remain unclassified.
const rules: ReadonlyArray<readonly [string, RegExp]> = [
  ["Ryby", /kapr|tresk|krev(et|et)|ustrice|candat|humr|morsky vlk|file z aljasky/u],
  ["Pečivo", /vanock|vanocand|veka|tortill|pletenec|rohlik|chleb/u],
  ["Drogerie", /antiperspirant|deosprej|pletovy krem|kolagenovy krem|nourishing krem|gel na holeni|zubni pasta|maska na vlasy|tonikum|\bedt\b|ampoule foam|cleansing oil|koule do koupele|kapesnick|tekuty skrob/u],
  ["Domácí potřeby", /nerezov[ay] (panev|hrnec)|sada priboru|svicka/u],
  ["Sladkosti", /cukrovi|pralinky|ferrero rocher|piskoty/u],
  ["Slané snacky", /precliky|(?:kesu|arasid|mandle|orech).*\bsolen|\bsolen\w*.*(?:kesu|arasid|mandle|orech)/u],
  ["Potraviny", /kesu|arasid|mandle|orech|cranberries|susene brusinky|coffee whitener/u],
  ["Ovoce a zelenina", /rajcat|brambor(?!ovy knedlik)|maliny|ananas|banan|papriky|citrony|\bkaki\b/u],
  ["Maso a uzeniny", /prosciutto|karbanatek|biftek|krkovic|mortadell|kruti|kruta|teleci|sadlo|sunka|salam|kureci/u],
  ["Mléčné výrobky", /pomazankove|yopro|vesela krava|smetanito|mascarpone|mozzarella|grana padano|jadel|banovecka motanicka|kyska|jogurt|maslo/u],
  ["Káva a čaj", /jihlavanka/u],
  ["Nápoje", /cola|pepsi/u],
  ["Potraviny", /povidla|omacka|majoneza|nudle|kroupy|\bmed\b|vejce|strouhanka|zavarka|sojove maxi platky|bramborovy knedlik|chia seminka|sunar bio krupky/u],
  ["Mražené", /kvetak obalovany/u],
];

export function inferSeoCategory(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  return rules.find(([, pattern]) => pattern.test(name))?.[0] ?? null;
}
