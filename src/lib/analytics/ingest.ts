import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { IncomingAnalyticsEvent, IncomingSessionHint } from "@/lib/analytics/parsePayload";
import { parseBrowserFamily, parseDeviceCategory } from "@/lib/analytics/uaHints";
import { clipText } from "@/lib/analytics/sanitize";

const OCCURRED_AT_SKEW_MS = 10 * 60 * 1000;

export type PersistRuntimeEventsInput = {
  events: IncomingAnalyticsEvent[];
  session: IncomingSessionHint | null;
  userAgent: string | null;
  country: string | null;
  region: string | null;
  authenticatedUserId: string | null;
  lastPathname: string | null;
};

export type PersistRuntimeEventsResult = {
  accepted: number;
  configured: boolean;
};

function ingestEnabled(): boolean {
  return process.env.SETRIK_WEB_ANALYTICS !== "0";
}

function isMissingRelation(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    message.includes("does not exist") ||
    message.includes("schema cache") ||
    message.includes("could not find the table")
  );
}

function resolveOccurredAt(raw: string | null, serverNow: Date): string {
  if (!raw) return serverNow.toISOString();
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return serverNow.toISOString();
  if (Math.abs(parsed - serverNow.getTime()) > OCCURRED_AT_SKEW_MS) {
    return serverNow.toISOString();
  }
  return new Date(parsed).toISOString();
}

export async function persistRuntimeEvents(
  input: PersistRuntimeEventsInput,
): Promise<PersistRuntimeEventsResult> {
  if (!ingestEnabled() || input.events.length === 0) {
    return { accepted: 0, configured: false };
  }

  const serverNow = new Date();
  const deviceCategory = parseDeviceCategory(input.userAgent);
  const browserFamily = parseBrowserFamily(input.userAgent);
  const country = clipText(input.country, 8);
  const region = clipText(input.region, 80);

  const rows = input.events.map((event) => {
    const occurredAt = resolveOccurredAt(event.occurredAt, serverNow);
    return {
      event_id: event.eventId,
      event_name: event.eventName,
      occurred_at: occurredAt,
      anonymous_id: event.anonymousId,
      authenticated_user_id: input.authenticatedUserId,
      session_id: event.sessionId,
      pathname: event.pathname,
      referrer: event.referrer,
      utm_source: event.utmSource,
      utm_medium: event.utmMedium,
      utm_campaign: event.utmCampaign,
      utm_term: event.utmTerm,
      utm_content: event.utmContent,
      device_category: deviceCategory,
      browser_family: browserFamily,
      country,
      region,
      entity_type: event.entityType,
      entity_id: event.entityId,
      offer_id: event.offerId,
      store_id: event.storeId,
      category: event.category,
      search_query: event.searchQuery,
      search_query_normalized: event.searchQueryNormalized,
      properties: event.properties,
      schema_version: event.schemaVersion,
    };
  });

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch {
    return { accepted: 0, configured: false };
  }

  const insert = await supabase
    .from("analytics_events")
    .upsert(rows, { onConflict: "event_id", ignoreDuplicates: true })
    .select("event_id");
  if (insert.error) {
    if (isMissingRelation(insert.error)) {
      return { accepted: 0, configured: false };
    }
    throw new Error("analytics_events_insert_failed");
  }
  const accepted = insert.data?.length ?? 0;

  const first = input.events[0];
  if (first && accepted > 0) {
    const last = input.events[input.events.length - 1]!;
    const lastOccurred = resolveOccurredAt(last.occurredAt, serverNow);
    const startedAt = input.session?.startedAt ?? resolveOccurredAt(first.occurredAt, serverNow);
    const landing = input.session?.landingPathname ?? first.pathname;
    const lastPath = input.lastPathname ?? last.pathname;
    const existing = await supabase
      .from("analytics_sessions")
      .select("session_id, authenticated_user_id, event_count")
      .eq("session_id", first.sessionId)
      .maybeSingle();
    if (existing.error && !isMissingRelation(existing.error)) {
      console.warn("[analytics] session lookup failed");
    } else if (existing.data) {
      const patch = await supabase
        .from("analytics_sessions")
        .update({
          last_activity_at: lastOccurred,
          last_pathname: lastPath,
          authenticated_user_id:
            input.authenticatedUserId ?? existing.data.authenticated_user_id ?? null,
          event_count: Math.max(0, Number(existing.data.event_count ?? 0)) + accepted,
        })
        .eq("session_id", first.sessionId);
      if (patch.error && !isMissingRelation(patch.error)) {
        console.warn("[analytics] session update failed");
      }
    } else {
      const inserted = await supabase.from("analytics_sessions").insert({
        session_id: first.sessionId,
        anonymous_id: first.anonymousId,
        authenticated_user_id: input.authenticatedUserId,
        started_at: startedAt,
        last_activity_at: lastOccurred,
        landing_pathname: landing,
        last_pathname: lastPath,
        initial_referrer: input.session?.initialReferrer ?? first.referrer,
        utm_source: input.session?.utmSource ?? first.utmSource,
        utm_medium: input.session?.utmMedium ?? first.utmMedium,
        utm_campaign: input.session?.utmCampaign ?? first.utmCampaign,
        utm_term: input.session?.utmTerm ?? first.utmTerm,
        utm_content: input.session?.utmContent ?? first.utmContent,
        is_returning: input.session?.isReturning === true,
        event_count: accepted,
      });
      if (inserted.error && !isMissingRelation(inserted.error)) {
        console.warn("[analytics] session insert failed");
      }
    }
  }

  return { accepted, configured: true };
}

export function analyticsRelationMissing(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  return isMissingRelation(error ?? null);
}
