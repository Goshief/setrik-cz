import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import type { OfferRow } from "@/lib/offerDisplay";

export const ADMIN_EDITOR_CHUNK_SIZE = 200;
const MAX_EDITOR_ROWS = 5_000;

/** Server-only catalog read after requireAdminPage. Never use for public props. */
export async function fetchAdminEditorOffers(): Promise<OfferRow[]> {
  const supabase = getSupabaseAdmin();
  const rows: OfferRow[] = [];
  for (let offset = 0; offset <= MAX_EDITOR_ROWS; offset += ADMIN_EDITOR_CHUNK_SIZE) {
    const { data, error } = await supabase
      .from("offers_visible")
      .select("*")
      .order("valid_from", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + ADMIN_EDITOR_CHUNK_SIZE - 1);
    if (error) {
      // Preserve a diagnostic code without throwing a plain PostgREST object.
      throw Object.assign(new Error("Admin editor catalog read failed"), {
        code: typeof error.code === "string" ? error.code : "ADMIN_CATALOG_READ_FAILED",
      });
    }
    const chunk = (data ?? []).map((row) => {
      const record = row as Record<string, unknown>;
      return { ...record, id: normalizeDatabaseOfferId(record.id) } as unknown as OfferRow;
    });
    rows.push(...chunk);
    if (rows.length > MAX_EDITOR_ROWS) {
      throw Object.assign(new Error("Admin editor catalog exceeds workspace limit"), {
        code: "ADMIN_CATALOG_LIMIT",
      });
    }
    if (chunk.length < ADMIN_EDITOR_CHUNK_SIZE) return rows;
  }
  return rows;
}
