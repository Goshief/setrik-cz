import { formatSupabaseError } from "./formatSupabaseError";
import { getSupabase } from "./supabaseClient";

export type QuarantineAdminRow = {
  id: string;
  import_id: string;
  reason: string;
  quarantine_reason: string | null;
  payload: Record<string, unknown> | null;
  created_at: string;
};

export type QuarantineAdminFilters = {
  reason?: string | null;
  limit?: number;
};

function normalizeReason(row: Record<string, unknown>): string {
  const reason = row.reason ?? row.quarantine_reason;
  return reason == null ? "" : String(reason);
}

function normalizePayload(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function mapQuarantineRow(row: Record<string, unknown>): QuarantineAdminRow {
  return {
    id: String(row.id ?? ""),
    import_id: String(row.import_id ?? ""),
    reason: normalizeReason(row),
    quarantine_reason:
      row.quarantine_reason == null ? null : String(row.quarantine_reason),
    payload: normalizePayload(row.payload),
    created_at: String(row.created_at ?? ""),
  };
}

/**
 * Admin quarantine list for /admin/quarantine.
 * Reads canonical quarantine contract: reason, quarantine_reason, payload, created_at, import_id.
 */
export async function getAdminQuarantineRows(
  filters: QuarantineAdminFilters = {},
): Promise<QuarantineAdminRow[]> {
  const supabase = getSupabase();
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 100);
  const reason = filters.reason?.trim();

  let query = supabase
    .from("offers_quarantine")
    .select("id, import_id, reason, quarantine_reason, payload, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (reason) {
    query = query.or(`reason.eq.${reason},quarantine_reason.eq.${reason}`);
  }

  const { data, error } = await query;
  if (error) throw new Error(formatSupabaseError(error));

  return ((data ?? []) as Record<string, unknown>[]).map(mapQuarantineRow);
}

/**
 * Admin quarantine detail for /admin/quarantine/[id].
 * Shows exact failure reason and original quarantined payload for invalid imports.
 */
export async function getAdminQuarantineRowById(
  id: string,
): Promise<QuarantineAdminRow | null> {
  const trimmedId = id.trim();
  if (!trimmedId) return null;

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("offers_quarantine")
    .select("id, import_id, reason, quarantine_reason, payload, created_at")
    .eq("id", trimmedId)
    .maybeSingle();

  if (error) throw new Error(formatSupabaseError(error));
  if (!data) return null;

  return mapQuarantineRow(data as Record<string, unknown>);
}
