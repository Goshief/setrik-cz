import type { PilotCategory } from "./types";

const FOOD_HINTS =
  /\b(máslo|maslo|mléko|mleko|sýr|syr|jogurt|chléb|chleb|pečivo|pecivo|šunka|sunka|maso|kuře|kure|ryba|ovoce|zelenina|vejce|mouka|těstoviny|testoviny|rýže|ryze|olej|cukr|sůl|sul|koření|koreni|čokoláda|cokolada|sušenky|susenky|káva|kava|čaj|caj|džus|dzus|limonáda|limonada|voda|cola|sirup|pivo nealko|nealkohol)\b/i;

const DRINK_HINTS =
  /\b(nápoj|napoj|džus|dzus|limonáda|limonada|cola|voda|minerálka|mineralka|sirup|iced tea|ledový čaj|ledovy caj|nealkohol)\b/i;

const DRUGSTORE_HINTS =
  /\b(toaletní papír|toaletni papir|kapesníčky|kapesnicky|mýdlo|mydlo|šampon|sampon|prací|praci|aviváž|avivaz|čistič|cistic|saponát|saponat|zubní|zubni|pleny|dámské vložky|damske vlozky|drogerie|utěrky|uterky|houbičky|houbicky)\b/i;

const OUT_OF_SCOPE =
  /\b(pivo(?! nealko)|víno|vino|whisky|vodka|gin|rum|sekt|alkohol|parkside|silvercrest|esmara|lupilu oblečení|naradi|nářadí|sekačka|sekacka|vrtačka|vrtacka|notebook|televize|sluchátka|sluchatka|kolo |květin|kvetin|kytice|granule pro|kočičí|kocici|psí krmivo|psi krmivo)\b/i;

export type ScopeInput = {
  rawName?: string | null;
  brand?: string | null;
  sourceText?: string | null;
  parserCategory?: string | null;
  analyticsCategory?: string | null;
  wonCategoryPrimary?: string | null;
};

function joined(input: ScopeInput): string {
  return [
    input.rawName,
    input.brand,
    input.sourceText,
    input.parserCategory,
    input.analyticsCategory,
    input.wonCategoryPrimary,
  ]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .join(" | ");
}

function wonPath(input: ScopeInput): string {
  return `${input.wonCategoryPrimary ?? ""} ${input.analyticsCategory ?? ""}`.toLowerCase();
}

/**
 * Conservative Lidl pilot allowlist. Unknown leaflet names stay out of scope
 * rather than becoming canonical products.
 */
export function classifyPilotScope(input: ScopeInput): {
  category: PilotCategory;
  in_scope: boolean;
} {
  const text = joined(input);
  const path = wonPath(input);

  if (OUT_OF_SCOPE.test(text) || /\b(alkohol|pivo a víno|pivo a vino|nápoje alkohol|napoje alkohol)\b/i.test(path)) {
    return { category: "out_of_scope", in_scope: false };
  }

  if (
    /\bdrugstore|drogerie|hygiena|čistic|cistic|domácnost\/|domacnost\//i.test(path) ||
    DRUGSTORE_HINTS.test(text)
  ) {
    return { category: "drugstore", in_scope: true };
  }

  if (
    /\bnápoj|napoj|drink/i.test(path) &&
    !/\balkohol/i.test(path) &&
    DRINK_HINTS.test(text)
  ) {
    return { category: "non_alcoholic_drink", in_scope: true };
  }

  if (
    input.analyticsCategory?.toLowerCase() === "food" ||
    /\bpotravin|mléčn|mlecne|ovoce|zelenina|maso|pekař|pekar/i.test(path) ||
    FOOD_HINTS.test(text)
  ) {
    if (DRINK_HINTS.test(text) && !/\balkohol/i.test(path)) {
      return { category: "non_alcoholic_drink", in_scope: true };
    }
    return { category: "food", in_scope: true };
  }

  return { category: "out_of_scope", in_scope: false };
}
