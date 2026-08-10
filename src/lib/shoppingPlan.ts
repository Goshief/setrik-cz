import { resolveOfferPrice } from "@/domain/offers/priceModel";
import type { OfferRow } from "@/lib/offerDisplay";
import { formatOfferNameWithPackaging } from "@/lib/offerPackaging";
import { getOffersForShoppingEntry } from "@/lib/shoppingListResolveOffers";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export type ShoppingPlanVariantId = "today" | "wait" | "split";

export type ShoppingPlanItem = {
  listKey: string;
  label: string;
  quantity: number;
  storeName: string;
  unitPriceKc: number;
  totalPriceKc: number;
  referenceTotalKc: number;
  validFrom: string | null;
  validTo: string | null;
};

export type ShoppingPlanVariant = {
  id: ShoppingPlanVariantId;
  title: string;
  available: boolean;
  complete: boolean;
  coveredItemCount: number;
  totalItemCount: number;
  totalKc: number | null;
  documentedSubtotalKc: number | null;
  savingsKc: number | null;
  storeNames: string[];
  items: ShoppingPlanItem[];
  unavailableReason: string | null;
};

export type ShoppingPlan = {
  itemCount: number;
  coveredItemCount: number;
  possibleSavingsKc: number | null;
  recommendedVariantId: ShoppingPlanVariantId | null;
  variants: ShoppingPlanVariant[];
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveItems(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
  todayYmd: string,
  validity: "active" | "future",
): ShoppingPlanItem[] {
  const items: ShoppingPlanItem[] = [];

  for (const entry of entries) {
    const candidates = getOffersForShoppingEntry(entry, offers);
    const priced = candidates
      .map((offer) => ({
        offer,
        price: resolveOfferPrice(offer, "shopping", todayYmd),
      }))
      .filter(
        ({ price }) =>
          price.isPubliclyUsable &&
          price.validityState === validity &&
          price.effectivePrice != null,
      )
      .sort(
        (a, b) =>
          (a.price.effectivePrice ?? Number.POSITIVE_INFINITY) -
          (b.price.effectivePrice ?? Number.POSITIVE_INFINITY),
      );
    const selected = priced[0];
    if (!selected || selected.price.effectivePrice == null) continue;

    const unitPriceKc = selected.price.effectivePrice;
    const referenceUnitKc = selected.price.referencePrice ?? unitPriceKc;
    items.push({
      listKey: entry.listKey,
      label: formatOfferNameWithPackaging(selected.offer) || entry.label,
      quantity: entry.quantity,
      storeName: formatStoreDisplayName(selected.offer.store_id),
      unitPriceKc,
      totalPriceKc: round2(unitPriceKc * entry.quantity),
      referenceTotalKc: round2(referenceUnitKc * entry.quantity),
      validFrom:
        typeof selected.offer.valid_from === "string"
          ? selected.offer.valid_from.slice(0, 10)
          : null,
      validTo:
        typeof selected.offer.valid_to === "string"
          ? selected.offer.valid_to.slice(0, 10)
          : null,
    });
  }

  return items;
}

function buildVariant({
  id,
  title,
  entries,
  items,
  available,
  unavailableReason,
}: {
  id: ShoppingPlanVariantId;
  title: string;
  entries: ShoppingListEntry[];
  items: ShoppingPlanItem[];
  available: boolean;
  unavailableReason: string | null;
}): ShoppingPlanVariant {
  const documentedSubtotalKc =
    items.length > 0
      ? round2(items.reduce((sum, item) => sum + item.totalPriceKc, 0))
      : null;
  const complete =
    available && entries.length > 0 && items.length === entries.length;
  const totalKc = complete ? documentedSubtotalKc : null;
  const savingsKc = null;

  return {
    id,
    title,
    available,
    complete,
    coveredItemCount: items.length,
    totalItemCount: entries.length,
    totalKc,
    documentedSubtotalKc,
    savingsKc,
    storeNames: [...new Set(items.map((item) => item.storeName))],
    items,
    unavailableReason,
  };
}

const RECOMMENDATION_ORDER: ShoppingPlanVariantId[] = [
  "today",
  "wait",
  "split",
];

export function computeShoppingPlan(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
  todayYmd = new Date().toISOString().slice(0, 10),
): ShoppingPlan {
  const activeItems = resolveItems(entries, offers, todayYmd, "active");
  const futureItems = resolveItems(entries, offers, todayYmd, "future");
  const activeStores = [...new Set(activeItems.map((item) => item.storeName))];

  const today = buildVariant({
    id: "today",
    title: "Nakoupit dnes",
    entries,
    items: activeItems,
    available: activeItems.length > 0,
    unavailableReason:
      entries.length === 0
        ? "Nejdřív přidej položky do nákupního seznamu."
        : activeItems.length === 0
          ? "Pro položky nemáme aktivní nabídky s doloženou cenou."
          : null,
  });

  const wait = buildVariant({
    id: "wait",
    title: "Počkat",
    entries,
    items: futureItems,
    available: futureItems.length > 0,
    unavailableReason:
      entries.length === 0
        ? "Nejdřív přidej položky do nákupního seznamu."
        : futureItems.length === 0
          ? "Nemáme spolehlivá budoucí data pro tyto položky."
          : null,
  });

  const canSplit =
    entries.length > 0 &&
    activeItems.length === entries.length &&
    activeStores.length >= 2;
  const split = buildVariant({
    id: "split",
    title: "Rozdělit nákup",
    entries,
    items: canSplit ? activeItems : [],
    available: canSplit,
    unavailableReason:
      entries.length === 0
        ? "Nejdřív přidej položky do nákupního seznamu."
        : activeItems.length !== entries.length
          ? "Rozdělení nelze spočítat, protože nejsou naceněné všechny položky."
          : activeStores.length < 2
            ? "Doložené položky jsou pouze v jednom obchodě."
            : null,
  });

  const rawVariants = [today, wait, split];
  const completeVariants = rawVariants
    .filter(
      (variant) =>
        variant.complete &&
        variant.totalKc != null &&
        Number.isFinite(variant.totalKc),
    );
  const distinctTotals = [
    ...new Set(completeVariants.map((variant) => variant.totalKc as number)),
  ];
  const hasComparableAlternatives = distinctTotals.length >= 2;
  const highestComparableTotal = hasComparableAlternatives
    ? Math.max(...distinctTotals)
    : null;
  const variants = rawVariants.map((variant) => ({
    ...variant,
    savingsKc:
      highestComparableTotal != null && variant.totalKc != null
        ? Math.max(0, round2(highestComparableTotal - variant.totalKc))
        : null,
  }));
  const comparable = variants
    .filter((variant) => variant.complete && variant.totalKc != null)
    .sort((a, b) => {
      const price = (a.totalKc ?? 0) - (b.totalKc ?? 0);
      if (Math.abs(price) > 0.009) return price;
      const stops = a.storeNames.length - b.storeNames.length;
      if (stops !== 0) return stops;
      return (
        RECOMMENDATION_ORDER.indexOf(a.id) -
        RECOMMENDATION_ORDER.indexOf(b.id)
      );
    });

  const possibleSavingsKc =
    hasComparableAlternatives && distinctTotals.length > 0
      ? round2(Math.max(...distinctTotals) - Math.min(...distinctTotals))
      : null;

  return {
    itemCount: entries.length,
    coveredItemCount: Math.max(
      0,
      ...variants.map((variant) => variant.coveredItemCount),
    ),
    possibleSavingsKc,
    recommendedVariantId: hasComparableAlternatives
      ? (comparable[0]?.id ?? null)
      : null,
    variants,
  };
}
