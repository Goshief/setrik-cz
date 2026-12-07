import type { OfferRow } from "@/lib/offerDisplay";
import { isDbTrue, parseOfferDateYmd } from "@/lib/offerDisplay";
import { parsePrice } from "@/lib/parsePrice";
import { bestPayableOfferKc } from "@/lib/shoppingListOfferBestPrice";
import type { ProductCardData } from "@/components/prehled/types";
import { NABIDKA_DETAIL_PAGE } from "@/app/homeCopy";

export function daysUntilValidFrom(offer: OfferRow): number | null {
  const ymd = parseOfferDateYmd(offer.valid_from);
  if (!ymd) return null;
  const d = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  const day = (x: Date) =>
    Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const diff = Math.ceil((day(d) - day(today)) / 86400000);
  return diff > 0 ? diff : null;
}

export function buildEsterkaSaysBullets(
  offer: OfferRow,
  card: ProductCardData,
): string[] {
  const out: string[] = [];
  const best = bestPayableOfferKc(offer);
  if (best != null && best > 0) {
    const price = best.toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
    out.push(`Aktuální doložená cena je ${price} Kč.`);
  }
  if (card.oftenDiscounted) {
    out.push("Tahle sleva se v podobných akcích opakuje.");
  }
  switch (card.status) {
    case "wait":
      out.push("V datech je nabídka označená pro porovnání s dalšími možnostmi.");
      break;
    case "buy":
      out.push("Nabídka má v datech aktuální akční cenu.");
      break;
    default:
      out.push("Podobné nabídky jsou dostupné v přehledu.");
  }
  return out.slice(0, 3);
}

export function historyLinesFromOffer(
  offer: OfferRow,
  card: ProductCardData,
): {
  usual: string | null;
  typicalRange: string | null;
  repeats: string | null;
} {
  const raw = offer as Record<string, unknown>;
  const standard = parsePrice(offer.price_standard);
  const usual =
    standard != null && standard > 0 ? `${Math.round(standard)} Kč` : null;

  const typicalRaw = raw.typical_price_per_unit;
  const typicalNum =
    typeof typicalRaw === "number"
      ? typicalRaw
      : typeof typicalRaw === "string"
        ? parsePrice(typicalRaw)
        : null;
  const typicalRange =
    typicalNum != null && typicalNum > 0
      ? `orientačně kolem ${Math.round(typicalNum)} Kč / jednotku`
      : usual != null
        ? "z letákových dat"
        : null;

  let repeats: string | null = null;
  if (
    isDbTrue(offer.is_future) ||
    String(offer.review_reason ?? "").toLowerCase().includes("often")
  ) {
    repeats = "V datech se podobné akce opakují — bez závazného cyklu.";
  } else if (card.oftenDiscounted) {
    repeats = "Podle značky v datech se sleva opakuje.";
  }

  return { usual, typicalRange, repeats };
}

export function premiumUnderKcHint(offer: OfferRow): string {
  const best = bestPayableOfferKc(offer);
  const loyalty = parsePrice(offer.price_with_loyalty_card);
  const hasLoyalty = isDbTrue(offer.has_loyalty_card_price);
  if (hasLoyalty && loyalty != null && loyalty > 0) {
    return `${loyalty.toLocaleString("cs-CZ", { maximumFractionDigits: 2 })} Kč`;
  }
  if (best != null && best > 0) {
    return `${best.toLocaleString("cs-CZ", { maximumFractionDigits: 2 })} Kč`;
  }
  return "aktuální akční hladinu";
}

export function premiumQuoteForOffer(offer: OfferRow): string {
  const hint = premiumUnderKcHint(offer);
  if (hint === "aktuální akční hladinu") {
    return NABIDKA_DETAIL_PAGE.premiumQuoteFallback;
  }
  return NABIDKA_DETAIL_PAGE.premiumQuoteTemplate(hint);
}

