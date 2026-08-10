import type { SupabaseClient } from "@supabase/supabase-js";
import { OFFERS_VISIBLE_COLUMN_LIST } from "@/lib/fetchOffersVisible";
import type { OfferRow } from "@/lib/offerDisplay";
import { applyOfferEditorial, type EditorialRuntimeContext } from "@/lib/offerEditorial";
import { applyOfferAdminOverrides } from "@/lib/offerAdminOverrides";
import { applyOfferImageOverrides } from "@/lib/offerImageOverrides";
import { sanitizeOfferSearchInput } from "@/lib/offerSearch";

/** Další sloupce z `offers_visible` potřebné pro `resolveOfferImageDecision`. */
export const ADMIN_IMAGE_OFFERS_EXTRA_COLUMNS = [
  "primary_image_asset_id",
  "display_image_source_type",
  "shadow_donor_product_id",
  "shadow_donor_asset_id",
  "shadow_match_rule",
  "shadow_match_confidence",
  "shadow_assigned_at",
  "shadow_assigned_by_version",
  "image_admin_approved",
  "image_shadow_disabled",
  "image_shadow_review_status",
] as const;

const ADMIN_SELECT_COLUMNS = [
  ...OFFERS_VISIBLE_COLUMN_LIST,
  ...ADMIN_IMAGE_OFFERS_EXTRA_COLUMNS,
] as const;

export function adminImageOffersSelectList(): string {
  return ADMIN_SELECT_COLUMNS.join(", ");
}

const editorialCtx: EditorialRuntimeContext = { includeUnpublished: true };

export async function pipeOffersForAdminImageUi(rows: OfferRow[]): Promise<OfferRow[]> {
  if (rows.length === 0) return rows;
  const editorial = await applyOfferEditorial(rows, editorialCtx);
  const admin = await applyOfferAdminOverrides(editorial);
  return applyOfferImageOverrides(admin);
}

export type FetchAdminImageOffersSqlArgs = {
  supabase: SupabaseClient;
  q?: string;
  storeId?: string;
  category?: string;
  limit: number;
};

/** Načte aktivní nabídky z DB (bez pipeline). */
export async function fetchAdminImageOffersRows(
  args: FetchAdminImageOffersSqlArgs,
): Promise<OfferRow[]> {
  const { supabase, storeId, category, limit } = args;
  const rawQ = sanitizeOfferSearchInput(args.q ?? "");

  let query = supabase
    .from("offers_visible")
    .select(adminImageOffersSelectList())
    .eq("is_active_today", true)
    .order("valid_to", { ascending: true, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 600));

  if (storeId && storeId.trim()) {
    query = query.eq("store_id", storeId.trim());
  }
  if (category && category.trim()) {
    query = query.eq("category", category.trim());
  }

  if (rawQ) {
    const pattern = `%${rawQ}%`;
    const esc = pattern.replace(/"/g, '""');
    const looksNumeric = /^\d+$/.test(rawQ);
    if (looksNumeric) {
      query = query.or(
        `extracted_name.ilike."${esc}",normalized_name.ilike."${esc}",brand.ilike."${esc}",id.eq.${rawQ}`,
      );
    } else {
      query = query.or(
        `extracted_name.ilike."${esc}",normalized_name.ilike."${esc}",brand.ilike."${esc}",product_family_key.ilike."${esc}",comparable_group_key.ilike."${esc}"`,
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`fetchAdminImageOffersRows: ${error.message}`);
  }
  return ((data ?? []) as unknown) as OfferRow[];
}
