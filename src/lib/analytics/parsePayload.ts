import {
  ANALYTICS_SCHEMA_VERSION,
  isAllowedIngestEventName,
  toCanonicalEventName,
  type CanonicalEventName,
} from "@/lib/analytics/taxonomy";
import {
  clipId,
  clipText,
  sanitizeProperties,
  sanitizeSearchText,
  type SanitizedProperties,
} from "@/lib/analytics/sanitize";
import { normalizeSearchQuery } from "@/lib/analytics/taxonomy";

export const MAX_RUNTIME_EVENTS_BODY_BYTES = 64 * 1024;
export const MAX_RUNTIME_EVENT_BATCH = 25;

export type IncomingAnalyticsEvent = {
  eventId: string;
  eventName: CanonicalEventName;
  occurredAt: string | null;
  anonymousId: string;
  sessionId: string;
  pathname: string | null;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  entityType: string | null;
  entityId: string | null;
  offerId: string | null;
  storeId: string | null;
  category: string | null;
  searchQuery: string | null;
  searchQueryNormalized: string | null;
  properties: SanitizedProperties;
  schemaVersion: number;
};

export type IncomingSessionHint = {
  startedAt: string | null;
  landingPathname: string | null;
  initialReferrer: string | null;
  isReturning: boolean;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
};

export type ParsePayloadResult =
  | {
      ok: true;
      events: IncomingAnalyticsEvent[];
      session: IncomingSessionHint | null;
      rejected: { reason: string }[];
    }
  | { ok: false; code: "VALIDATION_ERROR" | "PAYLOAD_TOO_LARGE"; message: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readName(record: Record<string, unknown>): string | null {
  const raw = record.event_name ?? record.eventName ?? record.name ?? record.catalogEvent ?? record.eventType;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function uuidLike(value: unknown): string | null {
  const text = clipId(value, 64);
  if (!text) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
  return text;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const ts = Date.parse(value);
  return Number.isFinite(ts) ? new Date(ts).toISOString() : null;
}

function pickUtm(record: Record<string, unknown>, key: string): string | null {
  return clipText(record[key] ?? record[key.replace("utm_", "utm")], 80);
}

export function isLegacyRuntimeOfferPayload(value: unknown): boolean {
  const record = asRecord(value);
  if (!record) return false;
  return typeof record.offerId === "string" && typeof record.eventType === "string";
}

function fromProductRecord(
  record: Record<string, unknown>,
  fallbacks: { anonymousId?: string | null; sessionId?: string | null },
): IncomingAnalyticsEvent | { reject: string } {
  const rawName = readName(record);
  if (!rawName) return { reject: "missing_event_name" };
  if (!isAllowedIngestEventName(rawName)) return { reject: "invalid_event_name" };
  const eventName = toCanonicalEventName(rawName);
  if (!eventName) return { reject: "invalid_event_name" };

  const anonymousId = uuidLike(record.anonymous_id ?? record.anonymousId) ?? uuidLike(fallbacks.anonymousId);
  const sessionId = uuidLike(record.session_id ?? record.sessionId) ?? uuidLike(fallbacks.sessionId);
  if (!anonymousId || !sessionId) return { reject: "missing_ids" };
  const occurredAt = isoOrNull(record.occurred_at ?? record.occurredAt);
  const suppliedEventId = uuidLike(record.event_id ?? record.eventId);
  // Old browser bundles did not send event_id. Their stable transport fields
  // still provide an idempotency key so a retried request is not double-counted.
  const eventId =
    suppliedEventId ??
    clipId(`legacy_${sessionId}_${occurredAt ?? "server"}_${eventName}`, 240);
  if (!eventId) return { reject: "missing_event_id" };

  // Never copy the entire transport envelope into JSON properties. It contains
  // identifiers, paths, referrers and timestamps that already have bounded,
  // dedicated columns.
  const propertiesSource = record.properties ?? record.catalogPayload ?? {};
  const properties = sanitizeProperties(propertiesSource);

  const offerId =
    clipId(record.offer_id ?? record.offerId ?? properties.offerId ?? properties.offer_id) ?? null;
  const storeId =
    clipId(record.store_id ?? record.storeId ?? properties.storeId ?? properties.store_id) ?? null;
  const category =
    clipText(record.category ?? properties.category, 80) ?? null;
  const searchQuery = sanitizeSearchText(
    record.search_query ??
      record.searchQuery ??
      properties.query ??
      properties.search_query,
  );
  const pathname = clipText(record.pathname ?? record.path ?? properties.pathname ?? properties.path, 300);
  const entityType = clipText(record.entity_type ?? record.entityType ?? properties.entity_type, 40);
  const entityId = clipId(record.entity_id ?? record.entityId ?? properties.entity_id);

  if (rawName === "sponsored_offer_click" || properties.sponsored === true) {
    properties.sponsored = true;
  }
  if (rawName && rawName !== eventName) {
    properties.original_event_name = rawName;
  }

  return {
    eventId,
    eventName,
    occurredAt,
    anonymousId,
    sessionId,
    pathname,
    referrer: clipText(record.referrer ?? properties.referrer, 400),
    utmSource: pickUtm(record, "utm_source"),
    utmMedium: pickUtm(record, "utm_medium"),
    utmCampaign: pickUtm(record, "utm_campaign"),
    utmTerm: pickUtm(record, "utm_term"),
    utmContent: pickUtm(record, "utm_content"),
    entityType,
    entityId,
    offerId,
    storeId,
    category,
    searchQuery,
    searchQueryNormalized: normalizeSearchQuery(searchQuery),
    properties,
    schemaVersion:
      typeof record.schema_version === "number" && Number.isFinite(record.schema_version)
        ? Math.max(1, Math.min(32, Math.floor(record.schema_version)))
        : ANALYTICS_SCHEMA_VERSION,
  };
}

function fromRuntimeOffer(
  record: Record<string, unknown>,
  fallbacks: { anonymousId?: string | null; sessionId?: string | null },
): IncomingAnalyticsEvent | { reject: string } {
  const mapped = {
    ...record,
    event_name: record.eventType,
    offer_id: record.offerId,
    store_id: record.storeId,
    properties: {
      source: record.source ?? null,
      name: record.name ?? null,
      badgeType: record.badgeType ?? null,
      position: record.position ?? null,
      sponsored: record.sponsored ?? null,
      subcategory: record.subcategory ?? null,
      brand: record.brand ?? null,
    },
  };
  return fromProductRecord(mapped, fallbacks);
}

function sessionFromRecord(record: Record<string, unknown> | null): IncomingSessionHint | null {
  if (!record) return null;
  return {
    startedAt: isoOrNull(record.started_at ?? record.startedAt),
    landingPathname: clipText(record.landing_pathname ?? record.landingPathname, 300),
    initialReferrer: clipText(record.initial_referrer ?? record.initialReferrer, 400),
    isReturning: record.is_returning === true || record.isReturning === true,
    utmSource: pickUtm(record, "utm_source"),
    utmMedium: pickUtm(record, "utm_medium"),
    utmCampaign: pickUtm(record, "utm_campaign"),
    utmTerm: pickUtm(record, "utm_term"),
    utmContent: pickUtm(record, "utm_content"),
  };
}

export function parseRuntimeEventsPayload(
  body: unknown,
  bodyBytes: number,
  fallbacks: { anonymousId?: string | null; sessionId?: string | null } = {},
): ParsePayloadResult {
  if (bodyBytes > MAX_RUNTIME_EVENTS_BODY_BYTES) {
    return { ok: false, code: "PAYLOAD_TOO_LARGE", message: "Payload is too large." };
  }
  if (body == null) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Missing JSON body." };
  }

  const rejected: { reason: string }[] = [];
  const events: IncomingAnalyticsEvent[] = [];
  let session: IncomingSessionHint | null = null;

  const push = (item: IncomingAnalyticsEvent | { reject: string }) => {
    if ("reject" in item) {
      rejected.push({ reason: item.reject });
      return;
    }
    events.push(item);
  };

  if (Array.isArray(body)) {
    if (body.length > MAX_RUNTIME_EVENT_BATCH) {
      return { ok: false, code: "VALIDATION_ERROR", message: "Batch is too large." };
    }
    for (const item of body) {
      const record = asRecord(item);
      if (!record) {
        rejected.push({ reason: "invalid_item" });
        continue;
      }
      push(
        isLegacyRuntimeOfferPayload(record)
          ? fromRuntimeOffer(record, fallbacks)
          : fromProductRecord(record, fallbacks),
      );
    }
  } else {
    const root = asRecord(body);
    if (!root) {
      return { ok: false, code: "VALIDATION_ERROR", message: "Invalid JSON object." };
    }
    session = sessionFromRecord(asRecord(root.session));
    const rootAnonymous = uuidLike(root.anonymous_id ?? root.anonymousId) ?? fallbacks.anonymousId;
    const rootSession = uuidLike(root.session_id ?? root.sessionId) ?? fallbacks.sessionId;
    const ids = { anonymousId: rootAnonymous, sessionId: rootSession };

    if (Array.isArray(root.events)) {
      if (root.events.length > MAX_RUNTIME_EVENT_BATCH) {
        return { ok: false, code: "VALIDATION_ERROR", message: "Batch is too large." };
      }
      for (const item of root.events) {
        const record = asRecord(item);
        if (!record) {
          rejected.push({ reason: "invalid_item" });
          continue;
        }
        push(fromProductRecord(record, ids));
      }
    } else if (root.event && asRecord(root.event)) {
      push(fromProductRecord(asRecord(root.event)!, ids));
    } else if (typeof root.catalogEvent === "string") {
      push(
        fromProductRecord(
          {
            ...root,
            event_name: root.catalogEvent,
            properties: asRecord(root.catalogPayload) ?? {},
          },
          ids,
        ),
      );
    } else if (isLegacyRuntimeOfferPayload(root)) {
      push(fromRuntimeOffer(root, ids));
    } else if (readName(root)) {
      push(fromProductRecord(root, ids));
    } else {
      return { ok: false, code: "VALIDATION_ERROR", message: "No events in payload." };
    }
  }

  if (events.length === 0) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: rejected[0]?.reason === "invalid_event_name" ? "Invalid event name." : "No valid events.",
    };
  }

  const first = events[0]!;
  if (
    events.some(
      (event) =>
        event.sessionId !== first.sessionId ||
        event.anonymousId !== first.anonymousId,
    )
  ) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "All events in a batch must use the same session.",
    };
  }

  return { ok: true, events, session, rejected };
}
