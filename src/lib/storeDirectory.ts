import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { StoreBranchRow } from "@/lib/storeBranches";

export function formatBranchAddress(branch: StoreBranchRow): string {
  return [branch.address_line, branch.postal_code, branch.city]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(", ");
}

export async function loadActiveStoreBranches(
  retailerId?: string,
): Promise<StoreBranchRow[]> {
  const supabase = await createServerSupabaseClient();
  let query = supabase
    .from("store_branches")
    .select(
      "id,retailer_id,branch_name,address_line,city,postal_code,latitude,longitude,is_active",
    )
    .eq("is_active", true)
    .order("city", { ascending: true })
    .order("branch_name", { ascending: true });

  if (retailerId) query = query.eq("retailer_id", retailerId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as StoreBranchRow[];
}

export async function loadActiveStoreBranch(
  retailerId: string,
  branchId: string,
): Promise<StoreBranchRow | null> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("store_branches")
    .select(
      "id,retailer_id,branch_name,address_line,city,postal_code,latitude,longitude,is_active",
    )
    .eq("retailer_id", retailerId)
    .eq("id", branchId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw error;
  return (data as StoreBranchRow | null) ?? null;
}
