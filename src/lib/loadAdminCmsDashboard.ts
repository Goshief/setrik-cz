import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export type AdminCmsRecentChange = {
  id: string;
  label: string;
  action: string;
  actor: string | null;
  occurredAt: string;
};

export type AdminCmsDashboard = {
  databaseConnected: boolean;
  storageConnected: boolean | null;
  publishedOffers: number | null;
  contentDrafts: number | null;
  workflowDrafts: number | null;
  reviewItems: number | null;
  mediaAssets: number | null;
  recentChanges: AdminCmsRecentChange[];
  contentUnavailable: boolean;
  warnings: string[];
  errors: string[];
};

export async function loadAdminCmsDashboard(): Promise<AdminCmsDashboard> {
  const errors: string[] = [];
  const warnings: string[] = [];
  try {
    const supabase = getSupabaseAdmin();

    // Lightweight DB ping — distinct from mere client construction.
    const ping = await supabase.from("content_entries").select("content_key", { head: true, count: "exact" }).limit(1);
    const databaseConnected = !ping.error;
    if (ping.error) {
      errors.push("databáze: ping content_entries selhal");
    }

    let storageConnected: boolean | null = null;
    try {
      const storage = await supabase.storage.from("product-types").list("", { limit: 1 });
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

    const [offers, contentDrafts, workflowDrafts, review, media, changes] =
      await Promise.all([
        supabase.from("offers_visible").select("id", { count: "exact", head: true }),
        supabase
          .from("content_entries")
          .select("content_key", { count: "exact", head: true })
          .not("draft_value", "is", null),
        supabase
          .from("entity_workflow_states")
          .select("entity_key", { count: "exact", head: true })
          .in("workflow_state", ["draft", "pending_review"]),
        supabase
          .from("admin_review_queue")
          .select("queue_item_id", { count: "exact", head: true }),
        supabase.from("media_library").select("id", { count: "exact", head: true }),
        supabase
          .from("content_entry_audit")
          .select("id, content_key, action, actor_email, created_at")
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

    const results = [offers, contentDrafts, workflowDrafts, review, media];
    const labels = ["nabídky", "koncepty obsahu", "workflow", "kontrola", "média"];
    results.forEach((result, index) => {
      if (result.error) errors.push(`${labels[index]}: data se nepodařilo načíst`);
    });
    if (changes.error) errors.push("poslední změny: data se nepodařilo načíst");

    const contentUnavailable = Boolean(ping.error || contentDrafts.error);
    if (contentUnavailable) {
      warnings.push(
        "CMS obsah je dočasně nedostupný — nezobrazujeme prázdnou konfiguraci jako platný stav.",
      );
    }
    if ((contentDrafts.count ?? 0) > 0) {
      warnings.push(`Čeká ${contentDrafts.count} obsahových konceptů na publikaci.`);
    }

    return {
      databaseConnected,
      storageConnected,
      publishedOffers: offers.error ? null : offers.count ?? null,
      contentDrafts: contentDrafts.error ? null : contentDrafts.count ?? null,
      workflowDrafts: workflowDrafts.error ? null : workflowDrafts.count ?? null,
      reviewItems: review.error ? null : review.count ?? null,
      mediaAssets: media.error ? null : media.count ?? null,
      recentChanges: changes.error
        ? []
        : (changes.data ?? []).map((item) => ({
            id: String(item.id),
            label: String(item.content_key),
            action: String(item.action),
            actor: item.actor_email ? String(item.actor_email) : null,
            occurredAt: String(item.created_at),
          })),
      contentUnavailable,
      warnings,
      errors,
    };
  } catch {
    return {
      databaseConnected: false,
      storageConnected: null,
      publishedOffers: null,
      contentDrafts: null,
      workflowDrafts: null,
      reviewItems: null,
      mediaAssets: null,
      recentChanges: [],
      contentUnavailable: true,
      warnings: [
        "CMS obsah je nedostupný — chyba načtení se nesmí zaměnit za prázdnou konfiguraci.",
      ],
      errors: ["Databáze momentálně neodpovídá."],
    };
  }
}
