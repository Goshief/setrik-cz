import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  isBusinessAuditReasonCode,
  loadBusinessAuditTimeline,
} from "@/lib/businessAudit";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/audit-events", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const reason = url.searchParams.get("reason");
  const limit = Number(url.searchParams.get("limit") ?? 100);

  const events = await loadBusinessAuditTimeline({
    entityType: url.searchParams.get("entity_type") ?? undefined,
    entityId: url.searchParams.get("entity_id") ?? undefined,
    actorId: url.searchParams.get("actor_id") ?? undefined,
    correlationId: url.searchParams.get("correlation_id") ?? undefined,
    reasonCode: isBusinessAuditReasonCode(reason) ? reason : undefined,
    limit: Number.isFinite(limit) ? limit : 100,
  });

  return NextResponse.json({
    source: "business_audit_admin",
    correlationId: guard.correlationId,
    events,
    timeline: events.map((event) => ({
      at: event.occurredAt,
      eventType: event.eventType,
      entity: `${event.entityType}:${event.entityId}`,
      actor: event.actor,
      reasonCodes: event.reasonCodes,
      idempotencyOutcome: event.idempotencyOutcome,
      sideEffects: event.sideEffects,
    })),
  });
}
