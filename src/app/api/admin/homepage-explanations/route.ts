import { NextResponse } from "next/server";
import { createInferenceAuditEvent } from "@/lib/bod98AiInferenceAuditTrail";
import { appendInferenceAuditEventNdjson } from "@/lib/bod98InferenceAuditAppendOnly";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  resolveHomepageExplanation,
  type HomepageExplanationContext,
} from "@/lib/homepageExplanationLayer";
import type { RankedHomepageOffer } from "@/lib/homepageRelevance";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/homepage-explanations", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100), 1), 300);
  const offerId = url.searchParams.get("offer_id");

  let query = guard.supabase
    .from("homepage_explanation_traces")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (offerId) query = query.eq("offer_id", offerId);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }

  return NextResponse.json({
    source: "homepage_explanation_admin",
    traces: data ?? [],
    supportTools: {
      displayedVsSuppressedReasons: "homepage_explanation_traces.suppressed_reasons",
      confidencePrivacyAudit: "homepage_explanation_traces.confidence_snapshot",
      sponsoredDisclosureInspector: "homepage_explanation_traces.sponsored_disclosure",
      experimentVariantAudit: "homepage_explanation_traces.text_variant",
      sourceReasonPayload: "homepage_explanation_traces.reason_payload",
    },
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/homepage-explanations", request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null) as {
    ranked?: RankedHomepageOffer;
    context?: HomepageExplanationContext;
  } | null;
  if (!body?.ranked || !body.context) {
    return NextResponse.json({ error: "ranked_and_context_required" }, { status: 400 });
  }

  const decision = resolveHomepageExplanation(body.ranked, body.context);

  appendInferenceAuditEventNdjson(
    createInferenceAuditEvent({
      entityType: "offer",
      entityId: String(body.ranked.offer.id),
      fieldName: "homepage_explanation_admin_http",
      valueKind: decision.displayed ? "calculated" : "fallback",
      confidence: decision.displayed ? decision.confidence : null,
      reason: "admin_route_POST_replay",
      pipelineVersion: "bod98-admin-homepage-explanations-v1",
      modelVersion: null,
      promptVersion: null,
      source: "api:/admin/homepage-explanations",
      invocation: "rules",
    }),
  );

  return NextResponse.json({
    source: "homepage_explanation_replay",
    decision,
    publicUiPayload: decision.displayed
      ? {
          text: decision.shortText,
          label: decision.label,
          disclosure: decision.disclosure,
        }
      : null,
  });
}
