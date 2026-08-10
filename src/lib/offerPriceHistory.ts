import { buildOfferPriceSourceOfTruth } from "@/domain/offers/priceSourceOfTruth";
import type { OfferRow } from "@/lib/offerDisplay";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type HistoryEntityType = "product_family_key" | "comparable_group_key" | "raw";

type OfferHistoryRow = Pick<
  OfferRow,
  | "id"
  | "store_id"
  | "product_family_key"
  | "comparable_group_key"
  | "price_total"
  | "price_standard"
  | "price_after_sale"
  | "price_with_loyalty_card"
  | "has_loyalty_card_price"
  | "promo_type"
> & {
  import_id?: string | number | null;
  created_at?: string | null;
  currency?: string | null;
};

export type PriceHistorySnapshot = {
  offersRawId: string;
  importId: string | null;
  storeId: string | null;
  entityKey: string;
  entityType: HistoryEntityType;
  capturedAt: string | null;
  currency: string | null;
  trackedPrice: number;
  metric: "effective_price";
};

export type PriceTrendDirection = "down" | "up" | "flat" | "none";

export type OfferPriceTrend = {
  direction: PriceTrendDirection;
  label: string;
  currentPrice: number | null;
  previousPrice: number | null;
  deltaAmount: number | null;
  deltaPercent: number | null;
  snapshotCount: number;
  distinctPriceCount: number;
  metric: "effective_price";
  lastCapturedAt: string | null;
  lastChangeAt: string | null;
};

export type OfferPriceHistoryView = {
  entityKey: string;
  entityType: HistoryEntityType;
  storeId: string | null;
  snapshots: PriceHistorySnapshot[];
  trend: OfferPriceTrend;
};

type OfferHistoryEntity = {
  storeId: string | null;
  entityKey: string;
  entityType: HistoryEntityType;
};

function parseTrackedPrice(row: OfferHistoryRow): number | null {
  const truth = buildOfferPriceSourceOfTruth(row as OfferRow);
  const resolved = truth.currentPrice ?? truth.effectivePrice ?? 0;
  return Number.isFinite(resolved) && resolved > 0 ? resolved : null;
}

export function getOfferHistoryEntity(offer: Pick<OfferRow, "id" | "store_id" | "product_family_key" | "comparable_group_key">): OfferHistoryEntity {
  const storeId =
    offer.store_id != null && String(offer.store_id).trim() !== ""
      ? String(offer.store_id).trim()
      : null;
  const productFamilyKey =
    offer.product_family_key != null && String(offer.product_family_key).trim() !== ""
      ? String(offer.product_family_key).trim()
      : null;
  if (productFamilyKey) {
    return {
      storeId,
      entityKey: productFamilyKey,
      entityType: "product_family_key",
    };
  }

  const comparableGroupKey =
    offer.comparable_group_key != null && String(offer.comparable_group_key).trim() !== ""
      ? String(offer.comparable_group_key).trim()
      : null;
  if (comparableGroupKey) {
    return {
      storeId,
      entityKey: comparableGroupKey,
      entityType: "comparable_group_key",
    };
  }

  return {
    storeId,
    entityKey: String(offer.id),
    entityType: "raw",
  };
}

function sortSnapshotsAscending(a: PriceHistorySnapshot, b: PriceHistorySnapshot): number {
  const aTime = a.capturedAt ?? "";
  const bTime = b.capturedAt ?? "";
  if (aTime !== bTime) return aTime.localeCompare(bTime, "cs");
  return a.offersRawId.localeCompare(b.offersRawId, "cs", { numeric: true });
}

export function buildOfferPriceTrend(snapshots: PriceHistorySnapshot[]): OfferPriceTrend {
  const sorted = [...snapshots].sort(sortSnapshotsAscending);
  const lastCapturedAt = sorted.at(-1)?.capturedAt ?? null;
  if (sorted.length === 0) {
    return {
      direction: "none",
      label: "Historie cen neni dostupna",
      currentPrice: null,
      previousPrice: null,
      deltaAmount: null,
      deltaPercent: null,
      snapshotCount: 0,
      distinctPriceCount: 0,
      metric: "effective_price",
      lastCapturedAt,
      lastChangeAt: null,
    };
  }

  const distinct: PriceHistorySnapshot[] = [];
  for (const snapshot of sorted) {
    const previous = distinct.at(-1);
    if (!previous || Math.abs(previous.trackedPrice - snapshot.trackedPrice) > 0.009) {
      distinct.push(snapshot);
    }
  }

  if (distinct.length === 1 && sorted.length === 1) {
    return {
      direction: "none",
      label: "Historie cen se teprve sbira",
      currentPrice: distinct[0]!.trackedPrice,
      previousPrice: null,
      deltaAmount: null,
      deltaPercent: null,
      snapshotCount: sorted.length,
      distinctPriceCount: 1,
      metric: "effective_price",
      lastCapturedAt,
      lastChangeAt: null,
    };
  }

  if (distinct.length === 1) {
    return {
      direction: "flat",
      label: "Cena beze zmeny",
      currentPrice: distinct[0]!.trackedPrice,
      previousPrice: distinct[0]!.trackedPrice,
      deltaAmount: 0,
      deltaPercent: 0,
      snapshotCount: sorted.length,
      distinctPriceCount: 1,
      metric: "effective_price",
      lastCapturedAt,
      lastChangeAt: sorted[0]?.capturedAt ?? null,
    };
  }

  const current = distinct.at(-1)!;
  const previous = distinct.at(-2)!;
  const deltaAmount = Math.round((current.trackedPrice - previous.trackedPrice) * 100) / 100;
  const deltaPercent =
    previous.trackedPrice > 0
      ? Math.round((deltaAmount / previous.trackedPrice) * 100)
      : null;

  if (deltaAmount < 0) {
    return {
      direction: "down",
      label: `Cena klesla o ${Math.abs(deltaPercent ?? 0)} %`,
      currentPrice: current.trackedPrice,
      previousPrice: previous.trackedPrice,
      deltaAmount,
      deltaPercent,
      snapshotCount: sorted.length,
      distinctPriceCount: distinct.length,
      metric: "effective_price",
      lastCapturedAt,
      lastChangeAt: current.capturedAt,
    };
  }

  if (deltaAmount > 0) {
    return {
      direction: "up",
      label: `Cena vzrostla o ${Math.abs(deltaPercent ?? 0)} %`,
      currentPrice: current.trackedPrice,
      previousPrice: previous.trackedPrice,
      deltaAmount,
      deltaPercent,
      snapshotCount: sorted.length,
      distinctPriceCount: distinct.length,
      metric: "effective_price",
      lastCapturedAt,
      lastChangeAt: current.capturedAt,
    };
  }

  return {
    direction: "flat",
    label: "Cena beze zmeny",
    currentPrice: current.trackedPrice,
    previousPrice: previous.trackedPrice,
    deltaAmount: 0,
    deltaPercent: 0,
    snapshotCount: sorted.length,
    distinctPriceCount: distinct.length,
    metric: "effective_price",
    lastCapturedAt,
    lastChangeAt: current.capturedAt,
  };
}

function snapshotFromRow(row: OfferHistoryRow, entity: OfferHistoryEntity): PriceHistorySnapshot | null {
  const trackedPrice = parseTrackedPrice(row);
  if (trackedPrice == null) return null;
  return {
    offersRawId: String(row.id),
    importId:
      row.import_id == null || String(row.import_id).trim() === ""
        ? null
        : String(row.import_id),
    storeId:
      row.store_id == null || String(row.store_id).trim() === ""
        ? null
        : String(row.store_id),
    entityKey: entity.entityKey,
    entityType: entity.entityType,
    capturedAt:
      row.created_at == null || String(row.created_at).trim() === ""
        ? null
        : String(row.created_at),
    currency:
      row.currency == null || String(row.currency).trim() === ""
        ? null
        : String(row.currency),
    trackedPrice,
    metric: "effective_price",
  };
}

async function fetchRowsByEntityType(
  storeId: string | null,
  entityType: HistoryEntityType,
  entityKeys: string[],
): Promise<OfferHistoryRow[]> {
  if (entityKeys.length === 0) return [];
  const supabase = getSupabaseAdmin();

  if (entityType === "raw") {
    const { data, error } = await supabase
      .from("offers_raw")
      .select(
        "id, import_id, store_id, product_family_key, comparable_group_key, price_total, price_standard, price_after_sale, price_with_loyalty_card, has_loyalty_card_price, promo_type, currency, created_at",
      )
      .in(
        "id",
        entityKeys.map((item) => Number(item)).filter((item) => Number.isFinite(item)),
      );
    if (error) throw error;
    return (data ?? []) as OfferHistoryRow[];
  }

  const query = supabase
    .from("offers_raw")
    .select(
      "id, import_id, store_id, product_family_key, comparable_group_key, price_total, price_standard, price_after_sale, price_with_loyalty_card, has_loyalty_card_price, promo_type, currency, created_at",
    )
    .eq("store_id", storeId ?? "");

  const { data, error } =
    entityType === "product_family_key"
      ? await query.in("product_family_key", entityKeys)
      : await query.in("comparable_group_key", entityKeys);

  if (error) throw error;
  return (data ?? []) as OfferHistoryRow[];
}

export async function fetchOfferPriceHistoryBatch(
  offers: OfferRow[],
): Promise<Map<string, OfferPriceHistoryView>> {
  const byOfferId = new Map<string, OfferPriceHistoryView>();
  if (offers.length === 0) return byOfferId;

  const entitiesByStoreAndType = new Map<string, Map<string, OfferHistoryEntity>>();
  const offerEntityById = new Map<string, OfferHistoryEntity>();

  for (const offer of offers) {
    const entity = getOfferHistoryEntity(offer);
    const offerId = String(offer.id);
    offerEntityById.set(offerId, entity);
    const bucketKey = `${entity.storeId ?? ""}::${entity.entityType}`;
    const bucket = entitiesByStoreAndType.get(bucketKey) ?? new Map<string, OfferHistoryEntity>();
    bucket.set(entity.entityKey, entity);
    entitiesByStoreAndType.set(bucketKey, bucket);
  }

  const snapshotsByEntity = new Map<string, PriceHistorySnapshot[]>();
  for (const [bucketKey, entityMap] of entitiesByStoreAndType.entries()) {
    const [storeIdRaw, entityType] = bucketKey.split("::") as [string, HistoryEntityType];
    const rows = await fetchRowsByEntityType(
      storeIdRaw || null,
      entityType,
      [...entityMap.keys()],
    );

    for (const row of rows) {
      const entity =
        entityType === "product_family_key"
          ? getOfferHistoryEntity({
              id: row.id,
              store_id: row.store_id ?? storeIdRaw,
              product_family_key: row.product_family_key ?? null,
              comparable_group_key: null,
            })
          : entityType === "comparable_group_key"
            ? getOfferHistoryEntity({
                id: row.id,
                store_id: row.store_id ?? storeIdRaw,
                product_family_key: null,
                comparable_group_key: row.comparable_group_key ?? null,
              })
            : getOfferHistoryEntity({
                id: row.id,
                store_id: row.store_id ?? storeIdRaw,
                product_family_key: null,
                comparable_group_key: null,
              });

      const key = `${entity.storeId ?? ""}::${entity.entityType}::${entity.entityKey}`;
      const snapshot = snapshotFromRow(row, entity);
      if (!snapshot) continue;
      const current = snapshotsByEntity.get(key) ?? [];
      current.push(snapshot);
      snapshotsByEntity.set(key, current);
    }
  }

  for (const offer of offers) {
    const offerId = String(offer.id);
    const entity = offerEntityById.get(offerId);
    if (!entity) continue;
    const key = `${entity.storeId ?? ""}::${entity.entityType}::${entity.entityKey}`;
    const snapshots = (snapshotsByEntity.get(key) ?? []).sort(sortSnapshotsAscending);
    byOfferId.set(offerId, {
      entityKey: entity.entityKey,
      entityType: entity.entityType,
      storeId: entity.storeId,
      snapshots,
      trend: buildOfferPriceTrend(snapshots),
    });
  }

  return byOfferId;
}

export async function fetchOfferPriceHistoryAuditByOfferId(
  offerId: string,
): Promise<OfferPriceHistoryView | null> {
  const supabase = getSupabaseAdmin();
  const numericId = Number(offerId);
  const query =
    Number.isFinite(numericId) && String(numericId) === offerId
      ? supabase
          .from("offers_raw")
          .select(
            "id, store_id, product_family_key, comparable_group_key, price_total, price_standard, price_after_sale, price_with_loyalty_card, has_loyalty_card_price, promo_type, import_id, currency, created_at",
          )
          .eq("id", numericId)
          .maybeSingle()
      : supabase
          .from("offers_raw")
          .select(
            "id, store_id, product_family_key, comparable_group_key, price_total, price_standard, price_after_sale, price_with_loyalty_card, has_loyalty_card_price, promo_type, import_id, currency, created_at",
          )
          .eq("id", offerId)
          .maybeSingle();

  const { data, error } = await query;
  if (error) throw error;
  if (!data) return null;

  const seedOffer = {
    id: data.id,
    import_id: data.import_id,
    store_id: data.store_id,
    extracted_name: null,
    normalized_name: null,
    product_family_key: data.product_family_key,
    comparable_group_key: data.comparable_group_key,
    price_total: data.price_total,
    price_standard: data.price_standard,
    price_after_sale: data.price_after_sale,
    price_with_loyalty_card: data.price_with_loyalty_card,
    has_loyalty_card_price: data.has_loyalty_card_price,
    promo_type: data.promo_type,
    brand: null,
    brand_type: null,
    category: null,
    currency: data.currency,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
  } satisfies OfferRow;
  const batch = await fetchOfferPriceHistoryBatch([seedOffer]);
  return batch.get(String(seedOffer.id)) ?? null;
}
