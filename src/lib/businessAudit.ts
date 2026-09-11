import { randomUUID } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const BUSINESS_AUDIT_REASON_CODES = [
  "LOW_CONFIDENCE_FALLBACK",
  "PRICE_BASELINE_MISSING",
  "AI_IMAGE_REJECTED",
  "CHAIN_PROMO_INFERENCE_USED",
  "SPONSORED_SLOT_FILLED",
  "WATCHLIST_ALERT_SUPPRESSED",
  "ADMIN_MANUAL_OVERRIDE",
  "IDEMPOTENT_RETRY_NOOP",
  "PLANNER_RECOMMENDATION_SELECTED",
  "IMPORT_REJECTED",
  "IMPORT_ACCEPTED",
  "EXPORT_GENERATED",
  "HARD_CLAIM_SUPPRESSED",
  "FALLBACK_FEED_ACTIVATED",
  "AI_RANKING_TOP_PICK",
  "RUNTIME_EVENT_ACCEPTED",
] as const;

export type BusinessAuditReasonCode = (typeof BUSINESS_AUDIT_REASON_CODES)[number];

export type BusinessAuditActorType =
  | "user"
  | "admin"
  | "system"
  | "ai"
  | "import_worker"
  | "scheduled_task"
  | "service";

export type BusinessAuditEventType =
  | "watchlist.write"
  | "watchlist.alert"
  | "pricing.claim"
  | "compare.claim"
  | "fallback.activation"
  | "ranking.decision"
  | "planner.save"
  | "admin.action"
  | "import.decision"
  | "export.generation"
  | "runtime.event"
  | "idempotency.outcome";

export type BusinessAuditActor = {
  type: BusinessAuditActorType;
  id: string | null;
  label?: string | null;
};

export type BusinessAuditSideEffect = {
  type: string;
  status: "triggered" | "suppressed" | "noop" | "failed";
  target?: string | null;
  reasonCode?: BusinessAuditReasonCode | null;
};

export type BusinessAuditEventInput = {
  eventType: BusinessAuditEventType;
  entityType: string;
  entityId: string;
  actor: BusinessAuditActor;
  correlationId: string;
  reasonCodes: BusinessAuditReasonCode[];
  occurredAt?: string;
  sourceStatus?: Record<string, unknown> | null;
  confidence?: number | null;
  fallbackMode?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  sideEffects?: BusinessAuditSideEffect[];
  payload?: Record<string, unknown>;
  idempotencyKey?: string | null;
  idempotencyOutcome?: "applied" | "noop" | "conflict" | "existing" | null;
};

export type BusinessAuditEvent = Required<
  Omit<
    BusinessAuditEventInput,
    | "occurredAt"
    | "sourceStatus"
    | "confidence"
    | "fallbackMode"
    | "before"
    | "after"
    | "sideEffects"
    | "payload"
    | "idempotencyKey"
    | "idempotencyOutcome"
  >
> & {
  id: string;
  occurredAt: string;
  sourceStatus: Record<string, unknown>;
  confidence: number | null;
  fallbackMode: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  diff: Record<string, { before: unknown; after: unknown }>;
  sideEffects: BusinessAuditSideEffect[];
  payload: Record<string, unknown>;
  privacy: { pii: "minimized"; rawPersonalData: false };
  idempotencyKey: string | null;
  idempotencyOutcome: "applied" | "noop" | "conflict" | "existing" | null;
};

export type BusinessAuditTimelineFilters = {
  entityType?: string;
  entityId?: string;
  actorId?: string;
  correlationId?: string;
  reasonCode?: BusinessAuditReasonCode;
};

const REASON_CODE_SET = new Set<string>(BUSINESS_AUDIT_REASON_CODES);

export function isBusinessAuditReasonCode(value: unknown): value is BusinessAuditReasonCode {
  return typeof value === "string" && REASON_CODE_SET.has(value);
}

export function normalizeBusinessAuditReasonCodes(values: unknown[]): BusinessAuditReasonCode[] {
  return [...new Set(values.filter(isBusinessAuditReasonCode))];
}

export function buildBusinessCorrelationId(prefix = "business"): string {
  return `${prefix}_${randomUUID()}`;
}

export function diffBusinessAuditState(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): Record<string, { before: unknown; after: unknown }> {
  const previous = before ?? {};
  const next = after ?? {};
  const keys = [...new Set([...Object.keys(previous), ...Object.keys(next)])].sort();
  return Object.fromEntries(
    keys
      .filter((key) => JSON.stringify(previous[key]) !== JSON.stringify(next[key]))
      .map((key) => [key, { before: previous[key] ?? null, after: next[key] ?? null }]),
  );
}

export function createBusinessAuditEvent(input: BusinessAuditEventInput): BusinessAuditEvent {
  const reasonCodes = normalizeBusinessAuditReasonCodes(input.reasonCodes);
  if (reasonCodes.length !== input.reasonCodes.length) {
    throw new Error("business_audit_invalid_reason_code");
  }
  if (!input.actor.type || input.actor.id === undefined) {
    throw new Error("business_audit_missing_actor");
  }
  if (!input.correlationId.trim()) {
    throw new Error("business_audit_missing_correlation_id");
  }
  return {
    id: randomUUID(),
    occurredAt: input.occurredAt ?? new Date().toISOString(),
    eventType: input.eventType,
    entityType: input.entityType,
    entityId: input.entityId,
    actor: {
      type: input.actor.type,
      id: input.actor.id ?? null,
      label: input.actor.label ?? null,
    },
    correlationId: input.correlationId,
    reasonCodes,
    sourceStatus: input.sourceStatus ?? {},
    confidence: input.confidence ?? null,
    fallbackMode: input.fallbackMode ?? null,
    before: input.before ?? null,
    after: input.after ?? null,
    diff: diffBusinessAuditState(input.before, input.after),
    sideEffects: input.sideEffects ?? [],
    payload: input.payload ?? {},
    privacy: { pii: "minimized", rawPersonalData: false },
    idempotencyKey: input.idempotencyKey ?? null,
    idempotencyOutcome: input.idempotencyOutcome ?? null,
  };
}

function toDbRow(event: BusinessAuditEvent) {
  return {
    id: event.id,
    occurred_at: event.occurredAt,
    event_type: event.eventType,
    entity_type: event.entityType,
    entity_id: event.entityId,
    actor_type: event.actor.type,
    actor_id: event.actor.id,
    actor_label: event.actor.label ?? null,
    correlation_id: event.correlationId,
    reason_codes: event.reasonCodes,
    source_status: event.sourceStatus,
    confidence: event.confidence,
    fallback_mode: event.fallbackMode,
    before_state: event.before,
    after_state: event.after,
    diff: event.diff,
    side_effects: event.sideEffects,
    payload: event.payload,
    privacy: event.privacy,
    idempotency_key: event.idempotencyKey,
    idempotency_outcome: event.idempotencyOutcome,
  };
}

function fromDbRow(row: Record<string, unknown>): BusinessAuditEvent {
  return {
    id: String(row.id),
    occurredAt: String(row.occurred_at),
    eventType: String(row.event_type) as BusinessAuditEventType,
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    actor: {
      type: String(row.actor_type) as BusinessAuditActorType,
      id: row.actor_id == null ? null : String(row.actor_id),
      label: row.actor_label == null ? null : String(row.actor_label),
    },
    correlationId: String(row.correlation_id),
    reasonCodes: normalizeBusinessAuditReasonCodes(Array.isArray(row.reason_codes) ? row.reason_codes : []),
    sourceStatus: (row.source_status ?? {}) as Record<string, unknown>,
    confidence: typeof row.confidence === "number" ? row.confidence : row.confidence == null ? null : Number(row.confidence),
    fallbackMode: row.fallback_mode == null ? null : String(row.fallback_mode),
    before: (row.before_state ?? null) as Record<string, unknown> | null,
    after: (row.after_state ?? null) as Record<string, unknown> | null,
    diff: (row.diff ?? {}) as Record<string, { before: unknown; after: unknown }>,
    sideEffects: (Array.isArray(row.side_effects) ? row.side_effects : []) as BusinessAuditSideEffect[],
    payload: (row.payload ?? {}) as Record<string, unknown>,
    privacy: (row.privacy ?? { pii: "minimized", rawPersonalData: false }) as BusinessAuditEvent["privacy"],
    idempotencyKey: row.idempotency_key == null ? null : String(row.idempotency_key),
    idempotencyOutcome: (row.idempotency_outcome ?? null) as BusinessAuditEvent["idempotencyOutcome"],
  };
}

function shouldPersistBusinessAuditEvent(event: BusinessAuditEvent): boolean {
  // During DB recovery, shed nonessential telemetry writes from request paths.
  // Keep state-changing/business-critical audit events.
  if (process.env.SUPABASE_SHED_AUDIT_WRITES !== "0") {
    const shedTypes: BusinessAuditEventType[] = [
      "export.generation",
      "runtime.event",
      "ranking.decision",
      "pricing.claim",
      "compare.claim",
      "fallback.activation",
    ];
    if (shedTypes.includes(event.eventType)) return false;
  }

  if (event.eventType !== "export.generation") return true;

  // Outside recovery, persist only exceptional export outcomes.
  return event.reasonCodes.some((reasonCode) => reasonCode !== "EXPORT_GENERATED");
}

export async function emitBusinessAuditEvent(input: BusinessAuditEventInput): Promise<BusinessAuditEvent> {
  const event = createBusinessAuditEvent(input);
  if (!shouldPersistBusinessAuditEvent(event)) return event;
  try {
    const { error } = await getSupabaseAdmin()
      .from("business_audit_events")
      .upsert(toDbRow(event), {
        onConflict: "idempotency_key",
        ignoreDuplicates: true,
      });
    if (error) {
      console.warn("[businessAudit] insert failed:", error.message);
    }
  } catch (error) {
    console.warn("[businessAudit] unavailable:", error);
  }
  return event;
}

export async function loadBusinessAuditTimeline(
  filters: BusinessAuditTimelineFilters & { limit?: number },
): Promise<BusinessAuditEvent[]> {
  let query = getSupabaseAdmin()
    .from("business_audit_events")
    .select("*")
    .order("occurred_at", { ascending: true })
    .limit(Math.min(Math.max(filters.limit ?? 100, 1), 500));

  if (filters.entityType) query = query.eq("entity_type", filters.entityType);
  if (filters.entityId) query = query.eq("entity_id", filters.entityId);
  if (filters.actorId) query = query.eq("actor_id", filters.actorId);
  if (filters.correlationId) query = query.eq("correlation_id", filters.correlationId);
  if (filters.reasonCode) query = query.contains("reason_codes", [filters.reasonCode]);

  const { data, error } = await query;
  if (error) {
    throw new Error(`business_audit_events read failed: ${error.message}`);
  }
  return ((data ?? []) as Array<Record<string, unknown>>).map(fromDbRow);
}

export function reconstructBusinessAuditTimeline(
  events: BusinessAuditEvent[],
  filters: BusinessAuditTimelineFilters = {},
): BusinessAuditEvent[] {
  return events
    .filter((event) => !filters.entityType || event.entityType === filters.entityType)
    .filter((event) => !filters.entityId || event.entityId === filters.entityId)
    .filter((event) => !filters.actorId || event.actor.id === filters.actorId)
    .filter((event) => !filters.correlationId || event.correlationId === filters.correlationId)
    .filter((event) => !filters.reasonCode || event.reasonCodes.includes(filters.reasonCode))
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}

export function dedupeBusinessAuditEvents(events: BusinessAuditEvent[]): BusinessAuditEvent[] {
  const seen = new Set<string>();
  return events.filter((event) => {
    const key =
      event.idempotencyKey ??
      `${event.eventType}:${event.entityType}:${event.entityId}:${event.correlationId}:${event.reasonCodes.join(",")}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
