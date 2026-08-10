/** Kanonické kategorie — jedna pravda pro UI a filtrování. */
export type CanonicalCategory =
  | "mliecne"
  | "maso_ryby"
  | "pecivo"
  | "ovoce_zelenina"
  | "napoje"
  | "trvanlive"
  | "mrazene"
  | "drogerie"
  | "ostatni";

const RAW_TO_CANONICAL: Array<{ test: RegExp; canonical: CanonicalCategory }> = [
  { test: /mléč|mleč|mliec|jogurt|mléko|syrov|sýr|maslo|smotan|kefír|tvaroh/i, canonical: "mliecne" },
  { test: /maso|uzen|šunk|šunky|klobás|ryb|kuře|vepř|hověz/i, canonical: "maso_ryby" },
  { test: /pečivo|chléb|chleba|rohlík|baget|bucht/i, canonical: "pecivo" },
  { test: /ovoce|zelenin|rajč|brambor|jablko|banán|citron/i, canonical: "ovoce_zelenina" },
  { test: /nápoj|víno|pivo|cola|minerál|džus|čaj|voda|limon/i, canonical: "napoje" },
  { test: /mražen|mraz|led/i, canonical: "mrazene" },
  { test: /droger|prací|čistič|papír|ubrousk/i, canonical: "drogerie" },
  { test: /trvanliv|konzerv|těstovin|rýže|mouka|cukr|olej|kečup|omáčk/i, canonical: "trvanlive" },
];

const LABELS_CS: Record<CanonicalCategory, string> = {
  mliecne: "Mléčné výrobky",
  maso_ryby: "Maso a ryby",
  pecivo: "Pečivo",
  ovoce_zelenina: "Ovoce a zelenina",
  napoje: "Nápoje",
  trvanlive: "Trvanlivé potraviny",
  mrazene: "Mražené",
  drogerie: "Drogerie",
  ostatni: "Ostatní",
};

export function mapRawCategoryToCanonical(raw: string | null | undefined): CanonicalCategory {
  const s = String(raw ?? "").trim();
  if (!s) return "ostatni";
  for (const { test, canonical } of RAW_TO_CANONICAL) {
    if (test.test(s)) return canonical;
  }
  return "ostatni";
}

export function canonicalCategoryLabel(c: CanonicalCategory): string {
  return LABELS_CS[c];
}
