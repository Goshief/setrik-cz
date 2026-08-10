import type { SupabaseClient } from "@supabase/supabase-js";
import { formatSupabaseError } from "./formatSupabaseError";
import { getSupabase } from "./supabaseClient";

type ImportRow = {
  id: string | number;
  batch_no?: string | number | null;
  created_at?: string | null;
  source_type?: string | null;
  source_url?: string | null;
  note?: string | null;
};

type OfferRow = {
  id: string | number;
  store_id: string | null;
  extracted_name: string | null;
  normalized_name: string | null;
  duplicate_candidate_key: string | null;
  pack_qty: number | null;
  pack_unit: string | null;
  unit_base: string | null;
  unit_base_qty: number | null;
  price_total: number | null;
  currency: string | null;
  valid_from: string | null;
  valid_to: string | null;
  import_id: string | null;
  inserted_at: string | null;
};

export type DuplicateBetweenImportsDetailRow = {
  id: string;
  storeId: string | null;
  extractedName: string | null;
  normalizedName: string | null;
  duplicateCandidateKey: string | null;
  packQty: number | null;
  packUnit: string | null;
  unitBase: string | null;
  unitBaseQty: number | null;
  priceTotal: number | null;
  currency: string | null;
  validFrom: string | null;
  validTo: string | null;
  importId: string | null;
  insertedAt: string | null;
  batchNo: string | null;
  importCreatedAt: string | null;
  sourceType: string | null;
  sourceUrl: string | null;
  note: string | null;
};

export async function getDuplicateBetweenImportsDetail(
  duplicateCandidateKey: string,
  storeId: string,
  supabaseClient?: SupabaseClient,
): Promise<DuplicateBetweenImportsDetailRow[]> {
  const supabase = supabaseClient ?? getSupabase();

  const { data, error } = await supabase
    .from("offers_raw")
    .select(
      "id, store_id, extracted_name, normalized_name, duplicate_candidate_key, pack_qty, pack_unit, unit_base, unit_base_qty, price_total, currency, valid_from, valid_to, import_id, inserted_at",
    )
    .eq("duplicate_candidate_key", duplicateCandidateKey)
    .eq("store_id", storeId)
    .not("import_id", "is", null)
    .order("valid_from", { ascending: false })
    .order("inserted_at", { ascending: false });

  if (error) {
    throw new Error(formatSupabaseError(error));
  }

  const rawRows = (data ?? []) as OfferRow[];
  if (rawRows.length === 0) {
    return [];
  }

  const importIds = [
    ...new Set(
      rawRows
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

  return rawRows.map((row) => {
    const importRow = row.import_id ? importsById.get(row.import_id) : undefined;

    return {
      id: String(row.id),
      storeId: row.store_id ?? null,
      extractedName: row.extracted_name ?? null,
      normalizedName: row.normalized_name ?? null,
      duplicateCandidateKey: row.duplicate_candidate_key ?? null,
      packQty: row.pack_qty ?? null,
      packUnit: row.pack_unit ?? null,
      unitBase: row.unit_base ?? null,
      unitBaseQty: row.unit_base_qty ?? null,
      priceTotal: row.price_total ?? null,
      currency: row.currency ?? null,
      validFrom: row.valid_from ?? null,
      validTo: row.valid_to ?? null,
      importId: row.import_id ?? null,
      insertedAt: row.inserted_at ?? null,
      batchNo:
        importRow?.batch_no == null ? null : String(importRow.batch_no),
      importCreatedAt: importRow?.created_at ?? null,
      sourceType: importRow?.source_type ?? null,
      sourceUrl: importRow?.source_url ?? null,
      note: importRow?.note ?? null,
    };
  });
}
