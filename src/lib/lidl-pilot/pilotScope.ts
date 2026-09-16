import type { PilotCategory } from "./types";

const FOOD_HINTS =
  /\b(maslo|mleko|syr|jogurt|chleb|pecivo|sunka|maso|kure|ryba|ovoce|zelenina|vejce|mouka|testoviny|ryze|olej|cukr|sul|koreni|cokolada|susenky|kava|caj)\b/;
const DRINK_HINTS =
  /\b(napoj|dzus|limonada|cola|voda|mineralka|sirup|iced tea|ledovy caj|nealkohol\w*)\b/;
const DRUGSTORE_HINTS =
  /\b(toaletni papir|kapesnicky|mydlo|sampon|praci|avivaz|cistic|saponat|zubni|pleny|damske vlozky|drogerie|uterky|houbicky)\b/;
const NON_ALCOHOL_HINTS = /\b(nealkohol\w*|bez alkoholu|0[,.]0\s*%)\b/;
const ALCOHOL_HINTS =
  /\b(pivo|vino|whisky|vodka|gin|rum|sekt|alkohol|liker|slivovice|fernet)\b/;
const NON_FOOD_HINTS =
  /\b(parkside|silvercrest|esmara|crivit|livergy|pepperts|naradi|vrtacka|sekacka|elektronika|spotrebic|notebook|televize|sluchatka|telefon|obleceni|odev|textil|obuv|zahrada|zahradni|kvetina|kvetiny|kytice|rostlina|rostliny|pet sortiment|chovatelske|krmivo|granule|kocici|psi krmivo|hracka|sportovni|autodoplnky)\b/;
const NON_FOOD_PATHS =
  /\b(naradi|elektronika|spotrebice|obleceni|odevy|textil|obuv|zahrada|kvetiny|rostliny|chovatelske potreby|pet sortiment|sport|auto|dilna)\b/;

export type ScopeInput = {
  rawName?: string | null;
  brand?: string | null;
  sourceText?: string | null;
  parserCategory?: string | null;
  analyticsCategory?: string | null;
  wonCategoryPrimary?: string | null;
};

function normalize(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function joined(input: ScopeInput): string {
  return [
    input.rawName,
    input.brand,
    input.sourceText,
    input.parserCategory,
    input.analyticsCategory,
    input.wonCategoryPrimary,
  ]
    .map(normalize)
    .filter(Boolean)
    .join(" | ");
}

function categoryPath(input: ScopeInput): string {
  return normalize(`${input.wonCategoryPrimary ?? ""} ${input.analyticsCategory ?? ""}`);
}

/**
 * Conservative Lidl pilot allowlist. Explicit deny rules win over category
 * hints; unknown items stay out of scope.
 */
export function classifyPilotScope(input: ScopeInput): {
  category: PilotCategory;
  in_scope: boolean;
} {
  const text = joined(input);
  const path = categoryPath(input);

  if (
    NON_FOOD_HINTS.test(text) ||
    NON_FOOD_PATHS.test(path) ||
    ((ALCOHOL_HINTS.test(text) || /\b(alkohol|pivo a vino|alkoholicke napoje)\b/.test(path)) &&
      !NON_ALCOHOL_HINTS.test(text))
  ) {
    return { category: "out_of_scope", in_scope: false };
  }

  if (
    /\b(drugstore|drogerie|hygiena|cistici prostredky|domacnost)\b/.test(path) ||
    DRUGSTORE_HINTS.test(text)
  ) {
    return { category: "drugstore", in_scope: true };
  }

  if (
    DRINK_HINTS.test(text) &&
    (!ALCOHOL_HINTS.test(text) || NON_ALCOHOL_HINTS.test(text))
  ) {
    return { category: "non_alcoholic_drink", in_scope: true };
  }

  if (
    normalize(input.analyticsCategory) === "food" ||
    /\b(potraviny|mlecne|ovoce|zelenina|maso|pekarna)\b/.test(path) ||
    FOOD_HINTS.test(text)
  ) {
    return { category: "food", in_scope: true };
  }

  return { category: "out_of_scope", in_scope: false };
}
