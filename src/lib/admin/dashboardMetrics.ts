import "server-only";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { getRecentImportsWithCounts, type ImportWithCounts } from "@/lib/importHistory";
import { timedAdminQuery } from "@/lib/admin/timedQuery";

export type AdminMetricSource =
  | "offers_visible"
  | "offers_raw"
  | "imports"
  | "offers_quarantine"
  | "content_entries"
  | "entity_workflow_states"
  | "admin_review_queue"
  | "media_library"
  | "content_entry_audit"
  | "admin_audit_log"
  | "store_branches";

export type AdminKpi = {
  id: string;
  label: string;
  value: number | null;
  source: AdminMetricSource;
  available: boolean;
  error?: string;
};

export type AdminDashboardActivity = {
  id: string;
  label: string;
  action: string;
  actor: string | null;
  occurredAt: string;
  source: AdminMetricSource;
};

export type AdminDashboardMetrics = {
  generatedAt: string;
  databaseConnected: boolean;
  storageConnected: boolean | null;
  analyticsConfigured: boolean;
  kpis: AdminKpi[];
  latestImports: ImportWithCounts[];
  recentActivity: AdminDashboardActivity[];
  warnings: string[];
  errors: string[];
};

type CountResult = { count: number | null; error: string | null };

async function exactCount(table: string): Promise<CountResult> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true });
  if (error) return { count: null, error: error.message };
  return { count: count ?? 0, error: null };
}

function kpi(
  id: string,
  label: string,
  source: AdminMetricSource,
  result: CountResult,
): AdminKpi {
  return {
    id,
    label,
    value: result.error ? null : result.count,
    source,
    available: !result.error,
    error: result.error ?? undefined,
  };
}

export async function loadAdminDashboardMetrics(): Promise<AdminDashboardMetrics> {
    const errors: string[] = [];
    const warnings: string[] = [];

  try {
    const supabase = getSupabaseAdmin();
    const ping = await timedAdminQuery("dashboard.ping.content_entries", async () =>
      await supabase.from("content_entries").select("content_key", { head: true, count: "exact" }).limit(1),
    );
    const databaseConnected = !ping.error;
    if (ping.error) errors.push("databáze: ping content_entries selhal");

    let storageConnected: boolean | null = null;
    try {
      const storage = await timedAdminQuery("dashboard.storage.product-types", async () =>
        await supabase.storage.from("product-types").list("", { limit: 1 }),
      );
      if (storage.error) {
        storageConnected = false;
        errors.push("úložiště: product-types není dostupné");
      } else {
        storageConnected = true;
      }
    } catch {
      storageConnected = false;
      errors.push("úložiště: kontrola selhala");
    }
    const analyticsProbe = await timedAdminQuery(
      "dashboard.ping.analytics_events",
      async () =>
        await supabase
          .from("analytics_events")
          .select("id", { head: true })
          .limit(1),
    );
    const analyticsConfigured = !analyticsProbe.error;

    const [
      visible,
      raw,
      imports,
      quarantine,
      drafts,
      workflow,
      review,
      media,
      changes,
      latestImports,
    ] = await Promise.all([
      timedAdminQuery("dashboard.count.offers_visible", () => exactCount("offers_visible")),
      timedAdminQuery("dashboard.count.offers_raw", () => exactCount("offers_raw")),
      timedAdminQuery("dashboard.count.imports", () => exactCount("imports")),
      timedAdminQuery("dashboard.count.offers_quarantine", () => exactCount("offers_quarantine")),
      timedAdminQuery("dashboard.count.content_drafts", async () => {
        const result = await supabase
          .from("content_entries")
          .select("content_key", { count: "exact", head: true })
          .not("draft_value", "is", null);
        return { count: result.error ? null : result.count ?? 0, error: result.error?.message ?? null };
      }),
      timedAdminQuery("dashboard.count.workflow_drafts", async () => {
        const result = await supabase
          .from("entity_workflow_states")
          .select("entity_key", { count: "exact", head: true })
          .in("workflow_state", ["draft", "pending_review"]);
        return { count: result.error ? null : result.count ?? 0, error: result.error?.message ?? null };
      }),
      timedAdminQuery("dashboard.count.admin_review_queue", async () => {
        const result = await supabase
          .from("admin_review_queue")
          .select("queue_item_id", { count: "exact", head: true });
        return { count: result.error ? null : result.count ?? 0, error: result.error?.message ?? null };
      }),
      timedAdminQuery("dashboard.count.media_library", () => exactCount("media_library")),
      timedAdminQuery("dashboard.recent.content_entry_audit", async () =>
        await supabase
          .from("content_entry_audit")
          .select("id, content_key, action, actor_email, created_at")
          .order("created_at", { ascending: false })
          .limit(8),
      ),
      timedAdminQuery("dashboard.recent.imports", async () => {
        try {
          return { rows: await getRecentImportsWithCounts(8, supabase), error: null as string | null };
        } catch (error) {
          return {
            rows: [] as ImportWithCounts[],
            error: error instanceof Error ? error.message : "imports se nepodařilo načíst",
          };
        }
      }),
    ]);

    const countKpis = [
      kpi("visible-offers", "Visible offers", "offers_visible", visible),
      kpi("raw-offers", "Raw offers", "offers_raw", raw),
      kpi("imports", "Imports", "imports", imports),
      kpi("quarantined-offers", "Quarantined offers", "offers_quarantine", quarantine),
      kpi("content-drafts", "Content drafts", "content_entries", drafts),
      kpi("workflow-drafts", "Workflow drafts", "entity_workflow_states", workflow),
      kpi("review-queue", "Review queue", "admin_review_queue", review),
      kpi("media-assets", "Media assets", "media_library", media),
    ];

    for (const item of countKpis) {
      if (!item.available) errors.push(`${item.label}: ${item.source} se nepodařilo načíst`);
    }
    if (changes.error) errors.push("poslední změny: content_entry_audit se nepodařilo načíst");
    if (latestImports.error) errors.push(`poslední importy: ${latestImports.error}`);

    const recentActivity: AdminDashboardActivity[] = changes.error
      ? []
      : (changes.data ?? []).map((item) => ({
          id: String(item.id),
          label: String(item.content_key),
          action: String(item.action),
          actor: item.actor_email ? String(item.actor_email) : null,
          occurredAt: String(item.created_at),
          source: "content_entry_audit" as const,
        }));

    return {
      generatedAt: new Date().toISOString(),
      databaseConnected,
      storageConnected,
      analyticsConfigured,
      kpis: countKpis,
      latestImports: latestImports.rows,
      recentActivity,
      warnings,
      errors,
    };
  } catch {
    return {
      generatedAt: new Date().toISOString(),
      databaseConnected: false,
      storageConnected: null,
      analyticsConfigured: false,
      kpis: [],
      latestImports: [],
      recentActivity: [],
      warnings: [],
      errors: ["Databáze momentálně neodpovídá."],
    };
  }
}
