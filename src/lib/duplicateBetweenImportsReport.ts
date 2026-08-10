import type { SupabaseClient } from "@supabase/supabase-js";
import { formatSupabaseError } from "./formatSupabaseError";
import { getSupabase } from "./supabaseClient";

type BaseRow = {
  duplicate_candidate_key: string | null;
  store_id: string | null;
  cnt: number | string;
  import_count: number | string;
  first_valid_from: string | null;
  last_valid_to: string | null;
};

type OffersRawGroupRow = {
  id: string | number;
  duplicate_candidate_key: string | null;
  store_id: string | null;
  import_id: string | null;
  extracted_name: string | null;
  normalized_name: string | null;
  price_total: number | null;
  valid_from: string | null;
  valid_to: string | null;
};

type ImportRow = {
  id: string | number;
  batch_no?: string | number | null;
  created_at?: string | null;
  source_type?: string | null;
  source_url?: string | null;
  note?: string | null;
};

export type DuplicateBetweenImportsImportContext = {
  importId: string;
  batchNo: string | null;
  createdAt: string | null;
  sourceType: string | null;
  sourceUrl: string | null;
  note: string | null;
  rowCount: number;
};

export type DuplicateBetweenImportsSampleOffer = {
  id: string;
  extractedName: string | null;
  normalizedName: string | null;
  priceTotal: number | null;
  validFrom: string | null;
  validTo: string | null;
  importId: string | null;
};

export type DuplicateBetweenImportsRow = {
  duplicate_candidate_key: string;
  store_id: string;
  cnt: number;
  import_count: number;
  first_valid_from: string | null;
  last_valid_to: string | null;
  imports: DuplicateBetweenImportsImportContext[];
  sampleOffers: DuplicateBetweenImportsSampleOffer[];
};

function makeGroupKey(duplicateCandidateKey: string, storeId: string) {
  return `${duplicateCandidateKey}__${storeId}`;
}

export async function getDuplicateBetweenImportsReport(
  limit = 200,
  supabaseClient?: SupabaseClient,
): Promise<DuplicateBetweenImportsRow[]> {
  const supabase = supabaseClient ?? getSupabase();

  const { data, error } = await supabase
    .from("offers_duplicate_between_imports")
    .select("*")
    .order("import_count", { ascending: false })
    .order("cnt", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(formatSupabaseError(error));
  }

  const baseRows = ((data ?? []) as BaseRow[])
    .filter(
      (row): row is Required<Pick<BaseRow, "duplicate_candidate_key" | "store_id">> &
        BaseRow =>
        Boolean(row.duplicate_candidate_key && row.store_id),
    )
    .map((row) => ({
      duplicate_candidate_key: row.duplicate_candidate_key!,
      store_id: row.store_id!,
      cnt: Number(row.cnt),
      import_count: Number(row.import_count),
      first_valid_from: row.first_valid_from,
      last_valid_to: row.last_valid_to,
    }));

  if (baseRows.length === 0) {
    return [];
  }

  const duplicateKeys = [...new Set(baseRows.map((row) => row.duplicate_candidate_key))];
  const storeIds = [...new Set(baseRows.map((row) => row.store_id))];
  const allowedGroups = new Set(
    baseRows.map((row) => makeGroupKey(row.duplicate_candidate_key, row.store_id)),
  );

  const { data: rawData, error: rawError } = await supabase
    .from("offers_raw")
    .select(
      "id, duplicate_candidate_key, store_id, import_id, extracted_name, normalized_name, price_total, valid_from, valid_to",
    )
    .in("duplicate_candidate_key", duplicateKeys)
    .in("store_id", storeIds)
    .not("import_id", "is", null)
    .order("valid_from", { ascending: false });

  if (rawError) {
    throw new Error(formatSupabaseError(rawError));
  }

  const groupRows = new Map<string, OffersRawGroupRow[]>();
  for (const row of (rawData ?? []) as OffersRawGroupRow[]) {
    if (!row.duplicate_candidate_key || !row.store_id) continue;
    const groupKey = makeGroupKey(row.duplicate_candidate_key, row.store_id);
    if (!allowedGroups.has(groupKey)) continue;

    const bucket = groupRows.get(groupKey);
    if (bucket) {
      bucket.push(row);
    } else {
      groupRows.set(groupKey, [row]);
    }
  }

  const importIds = [
    ...new Set(
      [...groupRows.values()]
        .flat()
        .map((row) => row.import_id)
        .filter((value): value is string => Boolean(value)),
    ),
  ];

  let importsById = new Map<string, ImportRow>();

  if (importIds.length > 0) {
    const { data: importsData, error: importsError } = await supabase
      .from("imports")
      .select("id, batch_no, created_at, source_type, source_url, note")
      .in("id", importIds);

    if (importsError) {
      throw new Error(formatSupabaseError(importsError));
    }

    importsById = new Map(
      ((importsData ?? []) as ImportRow[]).map((row) => [String(row.id), row]),
    );
  }

  return baseRows.map((row) => {
    const groupKey = makeGroupKey(row.duplicate_candidate_key, row.store_id);
    const rawRows = groupRows.get(groupKey) ?? [];
    const imports = new Map<string, DuplicateBetweenImportsImportContext>();

    for (const rawRow of rawRows) {
      const importId = rawRow.import_id;
      if (!importId) continue;

      const existing = imports.get(importId);
      if (existing) {
        existing.rowCount += 1;
        continue;
      }

      const importRow = importsById.get(importId);
      imports.set(importId, {
        importId,
        batchNo:
          importRow?.batch_no == null ? null : String(importRow.batch_no),
        createdAt: importRow?.created_at ?? null,
        sourceType: importRow?.source_type ?? null,
        sourceUrl: importRow?.source_url ?? null,
        note: importRow?.note ?? null,
        rowCount: 1,
      });
    }

    return {
      ...row,
      imports: [...imports.values()].sort((a, b) => {
        if (!a.createdAt && !b.createdAt) return a.importId.localeCompare(b.importId);
        if (!a.createdAt) return 1;
        if (!b.createdAt) return -1;
        return b.createdAt.localeCompare(a.createdAt);
      }),
      sampleOffers: rawRows.slice(0, 3).map((rawRow) => ({
        id: String(rawRow.id),
        extractedName: rawRow.extracted_name ?? null,
        normalizedName: rawRow.normalized_name ?? null,
        priceTotal: rawRow.price_total ?? null,
        validFrom: rawRow.valid_from ?? null,
        validTo: rawRow.valid_to ?? null,
        importId: rawRow.import_id ?? null,
      })),
    };
  });
}
