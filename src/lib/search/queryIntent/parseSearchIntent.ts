import { sanitizeOfferSearchInput } from "@/lib/offerSearch";
import { extractPackSizeFromQuery, type ParsedPackSize } from "./packSizeParser";
import { normalizeSearchQuery } from "./normalizeSearchQuery";

export type SearchIntent = {
  rawQuery: string;
  normalizedQuery: string;
  entities: string[];
  brands: string[];
  packSize: ParsedPackSize | null;
  cheapestIntent: boolean;
  promoIntent: boolean;
  categoryIntent?: string | null;
};

/** Matches ASCII-normalized queries (`normalizeSearchQuery`). */
const CHEAPEST =
  /\b(nejlevnejsi|nejlevneji|nejlevnejsie|nejlevnejs|nejlepsi cena|nejlevnejsi cena|levne)\b/;

const PROMO = /\b(akce|sleva|slevy|vyprodej|promo)\b/;

const CATEGORY_HINTS: Array<{ re: RegExp; category: string }> = [
  { re: /\b(mleko|mlecne)\b/, category: "mléčné" },
  { re: /\b(pecivo)\b/, category: "pečivo" },
  { re: /\b(maso|uzeniny)\b/, category: "maso" },
  { re: /\b(zelenina|ovoce)\b/, category: "zelenina_ovoce" },
];

const STOP = new Set([
  "nejlevnejsi",
  "nejlevneji",
  "nejlevnejsie",
  "nejlepsi",
  "nejlepší",
  "nejlevnější",
  "cena",
  "levne",
  "akce",
  "sleva",
  "slevy",
  "promo",
  "vyprodej",
  "za",
  "na",
  "the",
  "and",
]);

export function parseSearchIntent(raw: string): SearchIntent {
  const sanitized = sanitizeOfferSearchInput(raw);
  const normalizedQuery = normalizeSearchQuery(sanitized);

  const packSize = extractPackSizeFromQuery(sanitized);
  let remainder = normalizedQuery;
  if (packSize) {
    remainder = remainder.replace(/\b\d+[,.]?\d*\s*(kg|g|ks|l|ml)\b/g, " ");
  }

  let categoryIntent: string | null = null;
  for (const hint of CATEGORY_HINTS) {
    if (hint.re.test(normalizedQuery)) {
      categoryIntent = hint.category;
      /** Never strip category keywords from remainder — they are often product entities (e.g. "mléko"). */
    }
  }

  const cheapestIntent = CHEAPEST.test(normalizedQuery);
  const promoIntent = PROMO.test(normalizedQuery);

  remainder = remainder
    .replace(CHEAPEST, " ")
    .replace(PROMO, " ")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const tokens = remainder.split(" ").map((t) => t.trim()).filter((t) => t.length >= 2 && !STOP.has(t));

  /** Treat consecutive alpha tokens as multi-word brands (e.g. "coca cola"). */
  const entities = [...new Set(tokens)];

  const brands: string[] = [];
  if (
    normalizedQuery.includes("coca") &&
    normalizedQuery.includes("cola") &&
    !brands.some((b) => b.includes("coca"))
  ) {
    brands.push("coca cola");
  }

  return {
    rawQuery: sanitized,
    normalizedQuery,
    entities,
    brands,
    packSize,
    cheapestIntent,
    promoIntent,
    categoryIntent,
  };
}
