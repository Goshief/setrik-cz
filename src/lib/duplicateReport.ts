import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "./supabaseClient";
import { formatSupabaseError } from "./formatSupabaseError";

/** Jeden řádek z offers_duplicate_report view */
export type DuplicateReportRow = {
  duplicate_candidate_key: string;
  store_id: string;
  cnt: number;
  first_valid_from: string;
  last_valid_to: string;
};

/**
 * Duplicity: stejný duplicate_candidate_key v rámci store_id, více než 1 řádek.
 * Vyžaduje v Supabase SELECT politiku pro view offers_duplicate_report.
 */
export async function getDuplicateReport(
  limit = 100,
  supabaseClient?: SupabaseClient,
): Promise<DuplicateReportRow[]> {
  const supabase = supabaseClient ?? getSupabase();

  const { data, error } = await supabase
    .from("offers_duplicate_report")
    .select("*")
    .order("cnt", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(formatSupabaseError(error));
  }

  return data as DuplicateReportRow[];
}
