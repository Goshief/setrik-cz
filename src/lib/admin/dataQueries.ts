import "server-only";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  parseAdminTableState,
  sanitizeIlikeQuery,
  tableRange,
  type AdminTableState,
} from "@/lib/admin/queryState";
import { timedAdminQuery } from "@/lib/admin/timedQuery";
import { sanitizeAuditValue } from "@/lib/admin-audit-logger";
import type {
  AdminAuditListRow,
  AdminCategoryListRow,
  AdminOfferListRow,
  AdminProductListRow,
  AdminStoreListRow,
  AdminUserListRow,
} from "@/lib/admin/dataTypes";

export type { AdminAuditListRow, AdminCategoryListRow, AdminOfferListRow, AdminProductListRow, AdminStoreListRow, AdminUserListRow } from "@/lib/admin/dataTypes";

export type AdminListResult<T> = {
  rows: T[];
  total: number | null;
  state: AdminTableState;
  source: string;
  truncated: boolean;
};

const OFFER_SORT: Record<string, string> = {
  id: "id",
  title: "extracted_name",
  store: "store_id",
  category: "category",
  price: "price_total",
  validTo: "valid_to",
};

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function parseListRequest(url: URL, defaultSort: string): AdminTableState {
  return parseAdminTableState(url.searchParams, { defaultSort, defaultDir: "desc" });
}

export async function listAdminOffers(state: AdminTableState): Promise<AdminListResult<AdminOfferListRow>> {
  const supabase = getSupabaseAdmin();
  const { from, to } = tableRange(state);
  const sort = OFFER_SORT[state.sort] ?? "id";
  const q = sanitizeIlikeQuery(state.q);

  return timedAdminQuery("admin.list.offers_visible", async () => {
    let query = supabase
      .from("offers_visible")
      .select(
        "id, extracted_name, normalized_name, store_id, category, price_total, is_active_today, valid_to",
        { count: "exact" },
      )
      .order(sort, { ascending: state.dir === "asc" })
      .range(from, to);

    if (q) {
      query = query.or(
        `extracted_name.ilike.%${q}%,normalized_name.ilike.%${q}%,store_id.ilike.%${q}%,category.ilike.%${q}%`,
      );
    }
    const store = state.filters.store;
    if (store) query = query.eq("store_id", store);
    const category = state.filters.category;
    if (category) query = query.eq("category", category);

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);

    const rows = (data ?? []).map((row) => ({
      id: String(row.id),
      title: String(row.extracted_name || row.normalized_name || `Nabídka ${row.id}`),
      storeId: row.store_id == null ? null : String(row.store_id),
      category: row.category == null ? null : String(row.category),
      price: asNumber(row.price_total),
      active: typeof row.is_active_today === "boolean" ? row.is_active_today : null,
      validTo: row.valid_to == null ? null : String(row.valid_to),
    }));

    return {
      rows,
      total: count ?? rows.length,
      state,
      source: "offers_visible",
      truncated: false,
    };
  });
}

export async function listAdminProducts(
  state: AdminTableState,
): Promise<AdminListResult<AdminProductListRow>> {
  const supabase = getSupabaseAdmin();
  const { from } = tableRange(state);
  const q = sanitizeIlikeQuery(state.q);

  return timedAdminQuery("admin.list.product_families", async () => {
    const { data, error } = await supabase.rpc("admin_product_family_counts", {
      p_search: q || null,
      p_offset: from,
      p_limit: state.pageSize,
      p_sort: state.sort,
      p_direction: state.dir,
    });
    if (error) throw new Error(error.message);
    const sourceRows = (data ?? []) as Record<string, unknown>[];

    return {
      rows: sourceRows.map((row) => ({
        id: String(row.family_key),
        title: String(row.title || row.family_key),
        familyKey: String(row.family_key),
        brand: row.brand == null ? null : String(row.brand),
        category: row.category == null ? null : String(row.category),
        representativeOfferId: String(row.representative_offer_id),
        offerCount: Number(row.offer_count ?? 0),
        storeCount: Number(row.store_count ?? 0),
      })),
      total: Number(sourceRows[0]?.total_count ?? 0),
      state,
      source: "offers_visible.product_family_key (exact grouped identities)",
      truncated: false,
    };
  });
}

export async function listAdminStores(state: AdminTableState): Promise<AdminListResult<AdminStoreListRow>> {
  const supabase = getSupabaseAdmin();
  const { from, to } = tableRange(state);
  const q = sanitizeIlikeQuery(state.q);
  const sort =
    state.sort === "name"
      ? "branch_name"
      : state.sort === "city"
        ? "city"
        : state.sort === "retailer"
          ? "retailer_id"
          : "id";

  return timedAdminQuery("admin.list.store_branches", async () => {
    let query = supabase
      .from("store_branches")
      .select("id, retailer_id, branch_name, address_line, city, is_active", { count: "exact" })
      .order(sort, { ascending: state.dir === "asc" })
      .range(from, to);

    if (q) {
      query = query.or(
        `branch_name.ilike.%${q}%,city.ilike.%${q}%,retailer_id.ilike.%${q}%,address_line.ilike.%${q}%`,
      );
    }
    if (state.filters.active === "true") query = query.eq("is_active", true);
    if (state.filters.active === "false") query = query.eq("is_active", false);

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);

    return {
      rows: (data ?? []).map((row) => ({
        id: String(row.id),
        retailerId: String(row.retailer_id ?? ""),
        name: row.branch_name == null ? null : String(row.branch_name),
        city: row.city == null ? null : String(row.city),
        address: row.address_line == null ? null : String(row.address_line),
        active: typeof row.is_active === "boolean" ? row.is_active : null,
      })),
      total: count ?? 0,
      state,
      source: "store_branches",
      truncated: false,
    };
  });
}

export async function listAdminCategories(
  state: AdminTableState,
): Promise<AdminListResult<AdminCategoryListRow>> {
  const supabase = getSupabaseAdmin();
  const q = sanitizeIlikeQuery(state.q);
  const { from } = tableRange(state);

  return timedAdminQuery("admin.list.categories.offers_visible", async () => {
    const { data, error } = await supabase.rpc("admin_category_counts", {
      p_search: q || null,
      p_offset: from,
      p_limit: state.pageSize,
      p_sort: state.sort,
      p_direction: state.dir,
    });
    if (error) throw new Error(error.message);
    const sourceRows = (data ?? []) as Record<string, unknown>[];
    return {
      rows: sourceRows.map((row) => ({
        id: String(row.category),
        category: String(row.category),
        offerCount: Number(row.offer_count ?? 0),
      })),
      total: Number(sourceRows[0]?.total_count ?? 0),
      state,
      source: "offers_visible.category (exact grouped counts)",
      truncated: false,
    };
  });
}

export async function listAdminUsers(
  state: AdminTableState,
): Promise<AdminListResult<AdminUserListRow>> {
  const supabase = getSupabaseAdmin();
  const { from, to } = tableRange(state);
  const q = sanitizeIlikeQuery(state.q);

  return timedAdminQuery("admin.list.admin_users", async () => {
    let query = supabase
      .from("admin_users")
      .select("user_id, email, created_at", { count: "exact" })
      .order("created_at", { ascending: state.dir === "asc" })
      .range(from, to);
    if (q) query = query.ilike("email", `%${q}%`);
    const { data, error, count } = await query;
    if (error) throw new Error(error.message);
    return {
      rows: (data ?? []).map((row) => ({
        id: String(row.user_id),
        email: row.email == null ? null : String(row.email),
        createdAt: row.created_at == null ? null : String(row.created_at),
      })),
      total: count ?? 0,
      state,
      source: "admin_users",
      truncated: false,
    };
  });
}

export async function listAdminAuditLog(
  state: AdminTableState,
): Promise<AdminListResult<AdminAuditListRow>> {
  const supabase = getSupabaseAdmin();
  const { from, to } = tableRange(state);

  return timedAdminQuery("admin.list.admin_audit_log", async () => {
    const { data, error, count } = await supabase
      .from("admin_audit_log")
      .select(
        "id, user_id, admin_username, endpoint, method, http_status, correlation_id, error_message, details, created_at, actor_id, actor_email, action, entity_type, entity_id, metadata",
        { count: "exact" },
      )
      .order("created_at", { ascending: state.dir === "asc" })
      .range(from, to);

    if (error) {
      const slim = await supabase
        .from("admin_audit_log")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(from, to);
      if (slim.error) throw new Error(slim.error.message);
      return {
        rows: (slim.data ?? []).map(normalizeAuditRow),
        total: slim.count ?? 0,
        state,
        source: "admin_audit_log",
        truncated: false,
      };
    }

    return {
      rows: (data ?? []).map(normalizeAuditRow),
      total: count ?? 0,
      state,
      source: "admin_audit_log",
      truncated: false,
    };
  });
}

export function normalizeAuditRow(row: Record<string, unknown>) {
  const details =
    row.details && typeof row.details === "object" ? (row.details as Record<string, unknown>) : {};
  const metadata =
    row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : {};
  const merged = sanitizeAuditValue({ ...metadata, ...details }) as Record<string, unknown>;
  return {
    id: String(row.id ?? `${row.correlation_id ?? "audit"}-${row.created_at ?? ""}`),
    actor: String(row.actor_email || row.admin_username || row.actor_id || row.user_id || "unknown"),
    action: String(row.action || row.method || merged.action || "access"),
    entityType: row.entity_type == null ? String(merged.entityType ?? "") : String(row.entity_type),
    entityId: row.entity_id == null ? String(merged.entityId ?? "") : String(row.entity_id),
    occurredAt: String(row.created_at ?? ""),
    endpoint: row.endpoint == null ? null : String(row.endpoint),
    status: typeof row.http_status === "number" ? row.http_status : null,
    before: merged.before ?? null,
    after: merged.after ?? null,
  };
}
