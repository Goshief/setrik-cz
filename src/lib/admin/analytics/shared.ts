import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";

export type AnalyticsDataStatus = "ok" | "empty" | "not_configured" | "error";

export function analyticsStatusFromCount(
  configured: boolean,
  error: string | null,
  count: number,
): AnalyticsDataStatus {
  if (error) return "error";
  if (!configured) return "not_configured";
  if (count <= 0) return "empty";
  return "ok";
}

export async function probeAnalyticsTables(): Promise<{
  configured: boolean;
  error: string | null;
}> {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("analytics_events")
      .select("id", { head: true })
      .limit(1);
    if (!error) return { configured: true, error: null };
    if (analyticsRelationMissing(error)) return { configured: false, error: null };
    return { configured: true, error: error.message };
  } catch (error) {
    const message = error instanceof Error ? error.message : "analytics probe failed";
    if (/není nakonfigurován|not configured|missing/i.test(message)) {
      return { configured: false, error: null };
    }
    return { configured: false, error: message };
  }
}

export const PREDEFINED_FUNNELS = [
  {
    id: "discovery",
    name: "Objevování nabídek",
    description: "Návštěva → hledání → klik na nabídku → přidání do seznamu",
    steps: ["session_started", "search_performed", "offer_clicked", "add_to_list"] as const,
  },
  {
    id: "planning",
    name: "Plán nákupu",
    description: "Návštěva → nákupní seznam → plán nákupu",
    steps: ["session_started", "shopping_list_created", "shopping_plan_created"] as const,
  },
  {
    id: "registration",
    name: "Registrace",
    description: "Zahájení registrace → dokončení registrace",
    steps: ["registration_started", "registration_completed"] as const,
  },
] as const;

export type FunnelId = (typeof PREDEFINED_FUNNELS)[number]["id"];

export function findFunnel(id: string | null | undefined) {
  return PREDEFINED_FUNNELS.find((item) => item.id === id) ?? PREDEFINED_FUNNELS[0];
}

export const LIVE_WINDOW_MS = 5 * 60 * 1000;
export const LIVE_POLL_SECONDS = 15;
export const EVENT_EXPORT_MAX_ROWS = 5000;
