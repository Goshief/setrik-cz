import { resolveOfferPrice } from "@/domain/offers/priceModel";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  offerMatchesPolicy,
  type OfferMatchPolicy,
} from "@/lib/offerMatchPolicy";
import { formatOfferNameWithPackaging } from "@/lib/offerPackaging";
import { getOffersForShoppingEntry } from "@/lib/shoppingListResolveOffers";
import {
  shoppingListEntryMatchPolicy,
  type ShoppingListEntry,
} from "@/lib/shoppingListTypes";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export type ShoppingPlanVariantId = "today" | "wait" | "split";
export type ShoppingPlanOptions = {
  maxStores?: 1 | 2 | 3;
  allowedStoreIds?: readonly string[];
  /** Nejkratší vzdušná vzdálenost k pobočce řetězce; slouží jen jako tie-break a pro vysvětlení. */
  storeDistancesKm?: Readonly<Record<string, number>>;
  /** Výslovná pravidla, zda smí plán použít srovnatelnou nabídku nebo substituci. */
  matchPolicy?: OfferMatchPolicy;
};

export type ShoppingPlanItem = {
  listKey: string;
  label: string;
  quantity: number;
  storeId: string;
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
export type ShoppingStoreLimitVariant = {
  maxStores: 1 | 2 | 3;
  withinPreference: boolean;
  complete: boolean;
  coveredItemCount: number;
  totalItemCount: number;
  totalKc: number | null;
  documentedSubtotalKc: number | null;
  storeNames: string[];
  stopCount: number;
  distanceKm: number | null;
  items: ShoppingPlanItem[];
  explanation: string;
};

export type ShoppingPlan = {
  itemCount: number;
  coveredItemCount: number;
  possibleSavingsKc: number | null;
  recommendedVariantId: ShoppingPlanVariantId | null;
  recommendedStoreLimit: 1 | 2 | 3 | null;
  variants: ShoppingPlanVariant[];
  storeLimitVariants: ShoppingStoreLimitVariant[];
};

type PricedCandidate = {
  offer: OfferRow;
  effectivePrice: number;
  referencePrice: number;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

function filterOffers(
  offers: OfferRow[],
  options: ShoppingPlanOptions,
): OfferRow[] {
  if (!options.allowedStoreIds) return offers;
  const allowed = new Set(options.allowedStoreIds.map(String));
  return offers.filter((offer) => allowed.has(String(offer.store_id)));
}

function comparableOffersForEntry(
  entry: ShoppingListEntry,
  offers: OfferRow[],
  matchPolicy: OfferMatchPolicy,
): OfferRow[] {
  const exact = getOffersForShoppingEntry(entry, offers)[0];
  if (!exact) return [];

  return [
    exact,
    ...offers.filter(
      (candidate) =>
        String(candidate.id) !== String(exact.id) &&
        offerMatchesPolicy(exact, candidate, matchPolicy),
    ),
  ];
}

function pricedCandidatesForEntry(
  entry: ShoppingListEntry,
  offers: OfferRow[],
  todayYmd: string,
  validity: "active" | "future",
  matchPolicy: OfferMatchPolicy,
): PricedCandidate[] {
  return comparableOffersForEntry(entry, offers, matchPolicy)
    .map((offer) => {
      const price = resolveOfferPrice(offer, "shopping", todayYmd);
      if (
        !price.isPubliclyUsable ||
        price.validityState !== validity ||
        price.effectivePrice == null
      ) {
        return null;
      }
      return {
        offer,
        effectivePrice: price.effectivePrice,
        referencePrice: price.referencePrice ?? price.effectivePrice,
      };
    })
    .filter((candidate): candidate is PricedCandidate => candidate != null)
    .sort(
      (a, b) =>
        a.effectivePrice - b.effectivePrice ||
        String(a.offer.store_id).localeCompare(String(b.offer.store_id)) ||
        String(a.offer.id).localeCompare(String(b.offer.id)),
    );
}

function storeCombinations(stores: string[], maxStores: number): string[][] {
  const result: string[][] = [];

  function visit(start: number, selected: string[]) {
    if (selected.length > 0) result.push([...selected]);
    if (selected.length >= maxStores) return;

    for (let index = start; index < stores.length; index += 1) {
      selected.push(stores[index]);
      visit(index + 1, selected);
      selected.pop();
    }
  }

  visit(0, []);
  return result;
}

function chooseBestCandidates(
  candidateGroups: PricedCandidate[][],
  maxStores: 1 | 2 | 3,
  storeDistancesKm: Readonly<Record<string, number>> = {},
): Array<PricedCandidate | null> {
  const stores = [
    ...new Set(
      candidateGroups.flatMap((group) =>
        group.map((candidate) => String(candidate.offer.store_id)),
      ),
    ),
  ].sort();

  let best:
    | {
        selected: Array<PricedCandidate | null>;
        covered: number;
        total: number;
        distanceKm: number;
        stores: string[];
      }
    | undefined;

  for (const storesInPlan of storeCombinations(stores, maxStores)) {
    const allowed = new Set(storesInPlan);
    const selected = candidateGroups.map(
      (group) =>
        group.find((candidate) =>
          allowed.has(String(candidate.offer.store_id)),
        ) ?? null,
    );
    const chosen = selected.filter(
      (candidate): candidate is PricedCandidate => candidate != null,
    );
    const covered = chosen.length;
    const total = chosen.reduce(
      (sum, candidate) => sum + candidate.effectivePrice,
      0,
    );
    const distanceKm = storesInPlan.reduce(
      (sum, storeId) =>
        sum + (storeDistancesKm[storeId] ?? Number.POSITIVE_INFINITY),
      0,
    );

    const isBetter =
      !best ||
      covered > best.covered ||
      (covered === best.covered && total < best.total - 0.009) ||
      (covered === best.covered &&
        Math.abs(total - best.total) <= 0.009 &&
        storesInPlan.length < best.stores.length) ||
      (covered === best.covered &&
        Math.abs(total - best.total) <= 0.009 &&
        storesInPlan.length === best.stores.length &&
        distanceKm < best.distanceKm - 0.001) ||
      (covered === best.covered &&
        Math.abs(total - best.total) <= 0.009 &&
        storesInPlan.length === best.stores.length &&
        Math.abs(distanceKm - best.distanceKm) <= 0.001 &&
        storesInPlan.join("|") < best.stores.join("|"));

    if (isBetter) {
      best = { selected, covered, total, distanceKm, stores: storesInPlan };
    }
  }

  return best?.selected ?? candidateGroups.map(() => null);
}

function resolveItems(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
  todayYmd: string,
  validity: "active" | "future",
  maxStores: 1 | 2 | 3,
  storeDistancesKm: Readonly<Record<string, number>> = {},
  matchPolicy?: OfferMatchPolicy,
): ShoppingPlanItem[] {
  const groups = entries.map((entry) =>
    pricedCandidatesForEntry(
      entry,
      offers,
      todayYmd,
      validity,
      matchPolicy ?? shoppingListEntryMatchPolicy(entry),
    ),
  );
  const selected = chooseBestCandidates(
    groups,
    maxStores,
    storeDistancesKm,
  );
  const items: ShoppingPlanItem[] = [];

  entries.forEach((entry, index) => {
    const candidate = selected[index];
    if (!candidate) return;

    const unitPriceKc = candidate.effectivePrice;
    items.push({
      listKey: entry.listKey,
      label: formatOfferNameWithPackaging(candidate.offer) || entry.label,
      quantity: entry.quantity,
      storeId: String(candidate.offer.store_id),
      storeName: formatStoreDisplayName(candidate.offer.store_id),
      unitPriceKc,
      totalPriceKc: round2(unitPriceKc * entry.quantity),
      referenceTotalKc: round2(candidate.referencePrice * entry.quantity),
      validFrom:
        typeof candidate.offer.valid_from === "string"
          ? candidate.offer.valid_from.slice(0, 10)
          : null,
      validTo:
        typeof candidate.offer.valid_to === "string"
          ? candidate.offer.valid_to.slice(0, 10)
          : null,
    });
  });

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
  const documentedSubtotalKc = items.length
    ? round2(items.reduce((sum, item) => sum + item.totalPriceKc, 0))
    : null;
  const complete =
    available && entries.length > 0 && items.length === entries.length;
  return {
    id,
    title,
    available,
    complete,
    coveredItemCount: items.length,
    totalItemCount: entries.length,
    totalKc: complete ? documentedSubtotalKc : null,
    documentedSubtotalKc,
    savingsKc: null,
    storeNames: [...new Set(items.map((item) => item.storeName))],
    items,
    unavailableReason,
  };
}

function buildStoreLimitVariant(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
  todayYmd: string,
  maxStores: 1 | 2 | 3,
  preferenceLimit: 1 | 2 | 3,
  storeDistancesKm: Readonly<Record<string, number>>,
  matchPolicy?: OfferMatchPolicy,
): ShoppingStoreLimitVariant {
  const withinPreference = maxStores <= preferenceLimit;
  const items = withinPreference
    ? resolveItems(
        entries,
        offers,
        todayYmd,
        "active",
        maxStores,
        storeDistancesKm,
        matchPolicy,
      )
    : [];
  const documentedSubtotalKc = items.length
    ? round2(items.reduce((sum, item) => sum + item.totalPriceKc, 0))
    : null;
  const complete =
    withinPreference && entries.length > 0 && items.length === entries.length;
  const storeIds = [...new Set(items.map((item) => item.storeId))];
  const knownDistances = storeIds
    .map((storeId) => storeDistancesKm[storeId])
    .filter((value): value is number => Number.isFinite(value));
  const distanceKm =
    storeIds.length > 0 && knownDistances.length === storeIds.length
      ? round2(knownDistances.reduce((sum, value) => sum + value, 0))
      : null;
  const stopCount = storeIds.length;
  const explanation = !withinPreference
    ? `Varianta překračuje váš limit ${preferenceLimit} obchodů.`
    : entries.length === 0
      ? "Nejdřív přidejte položky do nákupního seznamu."
      : !complete
        ? `Doložené nabídky pokrývají ${items.length} z ${entries.length} položek.`
        : distanceKm != null
          ? `Celý seznam za ${documentedSubtotalKc} Kč v ${stopCount} ${stopCount === 1 ? "obchodě" : "obchodech"}; součet přímých vzdáleností k nejbližším pobočkám je ${distanceKm} km.`
          : `Celý seznam za ${documentedSubtotalKc} Kč v ${stopCount} ${stopCount === 1 ? "obchodě" : "obchodech"}.`;

  return {
    maxStores,
    withinPreference,
    complete,
    coveredItemCount: items.length,
    totalItemCount: entries.length,
    totalKc: complete ? documentedSubtotalKc : null,
    documentedSubtotalKc,
    storeNames: [...new Set(items.map((item) => item.storeName))],
    stopCount,
    distanceKm,
    items,
    explanation,
  };
}

const ORDER: ShoppingPlanVariantId[] = ["today", "wait", "split"];

export function computeShoppingPlan(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
  todayYmd = new Date().toISOString().slice(0, 10),
  options: ShoppingPlanOptions = {},
): ShoppingPlan {
  const maxStores = options.maxStores ?? 3;
  const eligibleOffers = filterOffers(offers, options);
  const storeDistancesKm = options.storeDistancesKm ?? {};
  const matchPolicy = options.matchPolicy;
  const activeItems = resolveItems(
    entries,
    eligibleOffers,
    todayYmd,
    "active",
    maxStores,
    storeDistancesKm,
    matchPolicy,
  );
  const futureItems = resolveItems(
    entries,
    eligibleOffers,
    todayYmd,
    "future",
    maxStores,
    storeDistancesKm,
    matchPolicy,
  );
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
    activeStores.length >= 2 &&
    activeStores.length <= maxStores;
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
            : activeStores.length > maxStores
              ? `Nákup překračuje limit ${maxStores} obchodů.`
              : null,
  });

  const raw = [today, wait, split];
  const complete = raw.filter(
    (variant) =>
      variant.complete &&
      variant.totalKc != null &&
      Number.isFinite(variant.totalKc),
  );
  const totals = [
    ...new Set(complete.map((variant) => variant.totalKc as number)),
  ];
  const comparable = totals.length >= 2;
  const high = comparable ? Math.max(...totals) : null;
  const variants = raw.map((variant) => ({
    ...variant,
    savingsKc:
      high != null && variant.totalKc != null
        ? Math.max(0, round2(high - variant.totalKc))
        : null,
  }));
  const ranked = variants
    .filter((variant) => variant.complete && variant.totalKc != null)
    .sort((a, b) => {
      const price = (a.totalKc ?? 0) - (b.totalKc ?? 0);
      if (Math.abs(price) > 0.009) return price;
      const stores = a.storeNames.length - b.storeNames.length;
      if (stores) return stores;
      return ORDER.indexOf(a.id) - ORDER.indexOf(b.id);
    });

  const storeLimitVariants = ([1, 2, 3] as const).map((limit) =>
    buildStoreLimitVariant(
      entries,
      eligibleOffers,
      todayYmd,
      limit,
      maxStores,
      storeDistancesKm,
      matchPolicy,
    ),
  );

  const rankedStoreLimits = storeLimitVariants
    .filter((variant) => variant.complete && variant.totalKc != null)
    .sort(
      (a, b) =>
        (a.totalKc ?? 0) - (b.totalKc ?? 0) ||
        a.stopCount - b.stopCount ||
        (a.distanceKm ?? Number.POSITIVE_INFINITY) -
          (b.distanceKm ?? Number.POSITIVE_INFINITY) ||
        a.maxStores - b.maxStores,
    );
  const storeTotals = [
    ...new Set(rankedStoreLimits.map((variant) => variant.totalKc as number)),
  ];
  const storeSavingsKc =
    storeTotals.length >= 2
      ? round2(Math.max(...storeTotals) - Math.min(...storeTotals))
      : null;

  return {
    itemCount: entries.length,
    coveredItemCount: Math.max(
      0,
      ...variants.map((variant) => variant.coveredItemCount),
    ),
    possibleSavingsKc:
      storeSavingsKc ??
      (comparable ? round2(Math.max(...totals) - Math.min(...totals)) : null),
    recommendedVariantId: comparable ? (ranked[0]?.id ?? null) : null,
    recommendedStoreLimit: rankedStoreLimits[0]?.maxStores ?? null,
    variants,
    storeLimitVariants,
  };
}
