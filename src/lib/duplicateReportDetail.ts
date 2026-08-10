import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "./supabaseClient";
import { formatSupabaseError } from "./formatSupabaseError";

/**
 * Detail řádku z offers_raw pro duplicate report
 * Ukazuje konkrétní nabídku, která je součástí duplicate skupiny
 */
export type DuplicateReportDetailRow = {
  id: string;
  store_id: string;
  extracted_name: string;
  normalized_name: string;
  normalized_name_canonical: string;
  duplicate_candidate_key: string;
  brand: string | null;
  brand_canonical: string | null;
  category: string | null;
  category_canonical: string | null;
  subcategory: string | null;
  subcategory_canonical: string | null;
  price_total: number | null;
  currency: string | null;
  pack_qty: number | null;
  pack_unit: string | null;
  unit_base: string | null;
  unit_base_qty: number | null;
  unit_price_value: number | null;
  unit_price_unit: string | null;
  valid_from: string;
  valid_to: string | null;
  is_multipack: boolean | null;
  multipack_count: number | null;
  import_id: string | null;
  review_status: string | null;
  review_reason: string | null;
  pipeline_version: string | null;
  pipeline_note: string | null;
  inserted_at: string | null;
};

/**
 * Vrátí konkrétní nabídky pro dané duplicate_candidate_key a store_id
 * (všechny řádky v té skupině)
 */
export async function getDuplicateReportDetail(
  duplicateCandidateKey: string,
  storeId: string,
  supabaseClient?: SupabaseClient,
): Promise<DuplicateReportDetailRow[]> {
  const supabase = supabaseClient ?? getSupabase();

  const { data, error } = await supabase
    .from("offers_raw")
    .select(
      `
      id,
      store_id,
      extracted_name,
      normalized_name,
      normalized_name_canonical,
      duplicate_candidate_key,
      brand,
      brand_canonical,
      category,
      category_canonical,
      subcategory,
      subcategory_canonical,
      price_total,
      currency,
      pack_qty,
      pack_unit,
      unit_base,
      unit_base_qty,
      unit_price_value,
      unit_price_unit,
      valid_from,
      valid_to,
      is_multipack,
      multipack_count,
      import_id,
      review_status,
      review_reason,
      pipeline_version,
      pipeline_note,
      inserted_at
      `,
    )
    .eq("duplicate_candidate_key", duplicateCandidateKey)
    .eq("store_id", storeId)
    .order("inserted_at", { ascending: false });

  if (error) {
    throw new Error(formatSupabaseError(error));
  }

  return data as DuplicateReportDetailRow[];
}
