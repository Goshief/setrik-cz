import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { getOffersForShoppingEntry } from "@/lib/shoppingListResolveOffers";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  bestPayableOfferKc,
  referenceBeforeBestPayKc,
  savingsVersusReferenceKc,
} from "@/lib/shoppingListOfferBestPrice";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { resolveOfferPrice } from "@/domain/offers/priceModel";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Jedna reprezentativní nabídka na řádek — stejná logika jako karty v UI. */
export function bestOfferForShoppingEntry(
  entry: ShoppingListEntry,
  offers: OfferRow[],
): OfferRow | null {
  const resolved = getOffersForShoppingEntry(entry, offers);
  const available = resolved.filter((offer) => bestPayableOfferKc(offer) != null);
  if (available.length === 0) return null;
  let best = available[0]!;
  let bestS = savingsVersusReferenceKc(best);
  for (let i = 1; i < available.length; i++) {
    const o = available[i]!;
    const s = savingsVersusReferenceKc(o);
    if (s > bestS) {
      best = o;
      bestS = s;
    }
  }
  return best;
}

export function shelfListPriceKc(offer: OfferRow): number | null {
  const pay = bestPayableOfferKc(offer);
  return pay == null ? null : (referenceBeforeBestPayKc(offer, pay) ?? pay);
}

/** Úspora z doložené reference vůči platné akční ceně téhož řádku nabídky.
 * Každou položku násobíme skutečným množstvím. Nepokryté položky se nezapočítají;
 * číslo proto nikdy nesmí být vydáváno za úsporu celého neověřeného seznamu.
 * Klubová cena není automaticky zahrnuta bez výslovné volby zákazníka.
 */
export function calculateShoppingListSavings(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
  today?: string | Date,
): {
  savingsKc: number;
  percent: number | null;
  referenceTotalKc: number;
  paidTotalKc: number;
  pricedEntryCount: number;
  discountedEntryCount: number;
  entryCount: number;
} {
  let savingsKc = 0;
  let referenceTotalKc = 0;
  let paidTotalKc = 0;
  let pricedEntryCount = 0;
  let discountedEntryCount = 0;
  for (const entry of entries) {
    const quantity = Number(entry.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    const offer = bestOfferForShoppingEntry(entry, offers);
    if (!offer) continue;
    const resolved = resolveOfferPrice(offer, "shopping", today);
    if (!resolved.isPubliclyUsable || resolved.validityState !== "active") continue;
    const pay = resolved.effectivePrice;
    if (pay == null) continue;
    pricedEntryCount++;
    paidTotalKc += pay * quantity;
    const reference = resolved.referencePrice;
    if (reference == null || reference <= pay || resolved.savingsAmount == null) continue;
    discountedEntryCount++;
    referenceTotalKc += reference * quantity;
    savingsKc += resolved.savingsAmount * quantity;
  }
  const rounded = round2(savingsKc);
  return {
    savingsKc: rounded,
    percent: referenceTotalKc > 0
      ? Math.round(rounded / referenceTotalKc * 100)
      : null,
    referenceTotalKc: round2(referenceTotalKc),
    paidTotalKc: round2(paidTotalKc),
    pricedEntryCount,
    discountedEntryCount,
    entryCount: entries.length,
  };
}

/**
 * Scénář A „dnes“: aktivní resolver reference, nebo nepodmíněná shopping cena,
 * pokud reference není k dispozici. Scénář B „nejlepší platba“: aktivní
 * nepodmíněná shopping cena. Loyalty cena nevstupuje do žádného součtu.
 */
export function computeCartScenarios(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
): {
  todayListTotal: number;
  bestPayTotal: number;
  scenarioSavings: number;
  matchedEntryCount: number;
  splitTotal: number | null;
  splitStoreLabels: string[];
} {
  let todayListTotal = 0;
  let bestPayTotal = 0;
  let matchedEntryCount = 0;

  for (const e of entries) {
    const best = bestOfferForShoppingEntry(e, offers);
    if (!best) continue;
    matchedEntryCount++;
    const shelf = shelfListPriceKc(best);
    const pay = bestPayableOfferKc(best);
    if (shelf != null) todayListTotal += shelf * e.quantity;
    if (pay != null) bestPayTotal += pay * e.quantity;
  }

  const hasCompleteCoverage =
    entries.length > 0 && matchedEntryCount === entries.length;
  const scenarioSavings = hasCompleteCoverage
    ? Math.max(0, round2(todayListTotal - bestPayTotal))
    : 0;

  const split = computeSplitTwoStores(entries, offers);

  return {
    todayListTotal: round2(todayListTotal),
    bestPayTotal: round2(bestPayTotal),
    scenarioSavings,
    matchedEntryCount,
    splitTotal: split.total,
    splitStoreLabels: split.labels,
  };
}

function computeSplitTwoStores(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
): { total: number | null; labels: string[] } {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const best = bestOfferForShoppingEntry(e, offers);
    if (!best?.store_id) continue;
    const sid = String(best.store_id);
    counts.set(sid, (counts.get(sid) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length < 2) {
    return { total: null, labels: [] };
  }
  const top2 = sorted.slice(0, 2).map(([id]) => id);
  const labels = top2.map((id) => formatStoreDisplayName(id));

  let total = 0;
  for (const e of entries) {
    const resolved = getOffersForShoppingEntry(e, offers);
    let minPay: number | null = null;
    for (const o of resolved) {
      if (!top2.includes(String(o.store_id ?? ""))) continue;
      const p = bestPayableOfferKc(o);
      if (p != null && (minPay == null || p < minPay)) minPay = p;
    }
    if (minPay != null) {
      total += minPay * e.quantity;
    } else {
      return { total: null, labels };
    }
  }

  return { total: round2(total), labels };
}
