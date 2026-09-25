import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export type PromoBadgeEventType = "badge_generated" | "badge_rendered" | "offer_clicked";

export type PromoBadgeEventInput = {
  offerId: string;
  eventType: PromoBadgeEventType;
  badgeType?: string | null;
  badgeSource?: string | null;
  confidence?: number | null;
  reasonCodes?: string[] | null;
  position?: number | null;
  source?: string | null;
  payload?: Record<string, unknown>;
  idempotencyKey?: string | null;
};

function toFinite(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeReasonCodes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item ?? "").trim())
    .filter(Boolean)
    .slice(0, 16);
}

function getSupabaseErrorMessage(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    return typeof message === "string" ? message : "";
  }
  return "";
}

function getSupabaseErrorCode(error: unknown): string {
  if (!error || typeof error !== "object" || !("code" in error)) return "";
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : "";
}

function isMissingPromoBadgeEventsTableError(error: unknown): boolean {
  const code = getSupabaseErrorCode(error);
  const message = getSupabaseErrorMessage(error).toLowerCase();

  return (
    code === "PGRST205" ||
    code === "42P01" ||
    (message.includes("promo_badge_events") &&
      (message.includes("could not find the table") ||
        message.includes("does not exist") ||
        message.includes("schema cache")))
  );
}

function handlePromoBadgeEventInsertError(error: unknown, operation: string): void {
  if (isMissingPromoBadgeEventsTableError(error)) {
    console.warn(
      `[promoBadgeEvents] Skipping ${operation}: public.promo_badge_events is missing. Apply the Supabase SQL migration to enable badge analytics.`,
    );
    return;
  }

  throw new Error(`promo_badge_events ${operation} failed: ${getSupabaseErrorMessage(error)}`);
}

function toPromoBadgeEventRow(event: PromoBadgeEventInput) {
  return {
    offer_id: event.offerId,
    event_type: event.eventType,
    badge_type: event.badgeType ?? null,
    badge_source: event.badgeSource ?? null,
    confidence: toFinite(event.confidence),
    reason_codes: normalizeReasonCodes(event.reasonCodes),
    position: event.position ?? null,
    source: event.source ?? null,
    payload: event.payload ?? {},
    idempotency_key: event.idempotencyKey ?? null,
  };
}

export async function recordPromoBadgeEvent(event: PromoBadgeEventInput): Promise<void> {
  // A homepage render must never persist badge_generated telemetry, even with opt-in.
  // Real render/click analytics retain the existing opt-in behavior.
  if (event.eventType === "badge_generated") return;
  if (process.env.SUPABASE_SHED_PROMO_BADGE_WRITES !== "0") return;
  const supabase = getSupabaseAdmin();
  const row = toPromoBadgeEventRow(event);
  const { error } = await supabase.from("promo_badge_events").insert(row);
  if (error) {
    handlePromoBadgeEventInsertError(error, "insert");
  }
}

export async function recordPromoBadgeEvents(events: PromoBadgeEventInput[]): Promise<void> {
  // Never store one row per offer on each homepage request.
  const trackableEvents = events.filter((event) => event.eventType !== "badge_generated");
  if (trackableEvents.length === 0) return;
  if (process.env.SUPABASE_SHED_PROMO_BADGE_WRITES !== "0") return;
  const supabase = getSupabaseAdmin();
  const rows = trackableEvents.map(toPromoBadgeEventRow);
  const { error } = await supabase.from("promo_badge_events").insert(rows);
  if (error) {
    handlePromoBadgeEventInsertError(error, "bulk insert");
  }
}
