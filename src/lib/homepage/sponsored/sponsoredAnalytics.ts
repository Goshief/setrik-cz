import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export type HomepageSponsoredAnalyticsPayload = {
  userId?: string | null;
  anonymousId?: string | null;
  campaignId: string;
  offerId?: number | null;
  entityKey?: string | null;
  eventType: "impression" | "slot_merge" | "blocked" | "downgraded";
};

/**
 * Persists sponsored-layer analytics only (never mixed into organic CTR aggregates).
 * Fire-and-forget safe.
 */
export function recordHomepageSponsoredEvent(payload: HomepageSponsoredAnalyticsPayload): void {
  recordHomepageSponsoredEvents([payload]);
}

export function recordHomepageSponsoredEvents(payloads: HomepageSponsoredAnalyticsPayload[]): void {
  const rows = payloads.map((payload) => ({
    user_id: payload.userId ?? null,
    anonymous_id: payload.anonymousId ?? null,
    campaign_id: payload.campaignId,
    offer_id: payload.offerId ?? null,
    entity_key: payload.entityKey ?? null,
    event_type: payload.eventType,
  }));
  if (rows.length === 0) return;

  void (async () => {
    try {
      const supabase = getSupabaseAdmin();
      await supabase.from("homepage_sponsored_impressions").insert(rows);
    } catch {
      /* ignore - fail-safe */
    }
  })();
}
