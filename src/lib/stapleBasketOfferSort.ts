import type { OfferRow } from "@/lib/offerDisplay";

/**
 * Běžné položky „košíku“ (mléko, máslo, …) — vyšší skóre = dříve v přehledu.
 * Slouží jen k řazení nabídek, ne k filtrování jiných obchodů.
 */
const STAPLE_PATTERNS: RegExp[] = [
  /\bmléko\b/i,
  /\bmáslo\b/i,
  /\bjogurt\b/i,
  /\bchléb/i,
  /\bvejc/i,
  /\bbanán/i,
  /\brajčat/i,
  /\bcoca/i,
  /\bpivo\b/i,
  /\bcukr\b/i,
  /\brýž/i,
  /\bmléčn/i,
  /\bgranul/i,
  /\btoaletní papír/i,
  /\bšampon/i,
  /\bkáva\b/i,
  /\bcola\b/i,
];

function stapleScore(name: string | null | undefined): number {
  const n = String(name ?? "").toLowerCase();
  if (!n.trim()) return 0;
  let s = 0;
  for (const re of STAPLE_PATTERNS) {
    if (re.test(n)) s += 1;
  }
  return s;
}

/**
 * Seřadí nabídky: nejdřív běžné potraviny / drogerie (podle názvu), jinak zachová pořadí.
 * Stabilní řazení při stejném skóre.
 */
export function sortOffersStapleFirst(offers: OfferRow[]): OfferRow[] {
  const indexed = offers.map((o, i) => ({
    o,
    i,
    score: stapleScore(o.extracted_name ?? o.normalized_name),
  }));
  indexed.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.i - b.i;
  });
  return indexed.map((x) => x.o);
}
