import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  applyHumanApproval,
  detectConfidenceDrift,
  resolveConfidenceDecision,
  routeConfidenceReview,
  type ConfidenceFeature,
} from "@/lib/confidenceGovernance";

const FEATURE_FIELDS: Array<{
  feature: ConfidenceFeature;
  metadataKey: string;
  fallbackField?: string;
}> = [
  { feature: "pricing", metadataKey: "price_total" },
  { feature: "promo_badge", metadataKey: "promo_badge", fallbackField: "badge_confidence" },
  { feature: "family_key", metadataKey: "family_key" },
  { feature: "taxonomy", metadataKey: "subcategory" },
  { feature: "watchlist_alert", metadataKey: "price_total" },
];

function numeric(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function metadataConfidence(
  metadata: Record<string, { confidence?: unknown; source?: unknown }> | null,
  key: string,
): number | null {
  return numeric(metadata?.[key]?.confidence);
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/confidence", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 250), 1), 500);
  const storeId = url.searchParams.get("store_id");

  let query = guard.supabase
    .from("offers_visible")
    .select("id, store_id, extracted_name, price_total_type, badge_confidence, editorial_source_metadata, review_status")
    .order("id", { ascending: false })
    .limit(limit);
  if (storeId) query = query.eq("store_id", storeId);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const decisions = ((data ?? []) as Array<{
    id: string | number;
    store_id: string | number | null;
    extracted_name: string | null;
    price_total_type?: string | null;
    badge_confidence?: unknown;
    editorial_source_metadata?: Record<string, { confidence?: unknown; source?: unknown }> | null;
  }>).flatMap((row) =>
    FEATURE_FIELDS.map((field) => {
      const metadataScore = metadataConfidence(row.editorial_source_metadata ?? null, field.metadataKey);
      const fallbackScore = field.fallbackField === "badge_confidence" ? numeric(row.badge_confidence) : null;
      const explicitPrice = field.feature === "pricing" && row.price_total_type !== "inferred";
      const decision = resolveConfidenceDecision({
        feature: field.feature,
        score: metadataScore ?? fallbackScore ?? (explicitPrice ? 0.96 : null),
        evidence: {
          sourceCount: metadataScore != null || fallbackScore != null || explicitPrice ? 2 : 0,
          sourceQuality: metadataScore ?? fallbackScore ?? (explicitPrice ? 0.96 : undefined),
          pricingConsistency: field.feature === "pricing" && explicitPrice ? 0.96 : undefined,
          sourceChain: [
            metadataScore != null ? `metadata:${field.metadataKey}` : "metadata_missing",
            fallbackScore != null ? "column_fallback" : "no_column_fallback",
          ],
          retailerId: row.store_id == null ? null : String(row.store_id),
          featureContext: row.extracted_name,
          ruleVersion: "admin_confidence_route_v1",
        },
      });
      return {
        entityId: String(row.id),
        title: row.extracted_name,
        retailerId: row.store_id == null ? null : String(row.store_id),
        decision,
        review: routeConfidenceReview({ entityId: String(row.id), decision }),
      };
    }),
  );

  const queue = decisions
    .filter((item) => item.review)
    .sort((a, b) => {
      const risk = { high: 3, medium: 2, low: 1 };
      return risk[b.review!.risk] - risk[a.review!.risk];
    })
    .slice(0, 100);
  const drift = detectConfidenceDrift(
    decisions.map((item) => ({
      retailerId: item.retailerId,
      feature: item.decision.feature,
      decision: item.decision,
    })),
  );

  return NextResponse.json({
    source: "confidence_governance_runtime",
    thresholdVersion: decisions[0]?.decision.provenance.governanceVersion ?? "bod56-confidence-governance-v1",
    totalDecisions: decisions.length,
    lowConfidenceQueue: queue,
    drift,
    histograms: decisions.reduce<Record<string, Record<string, number>>>((acc, item) => {
      const feature = item.decision.feature;
      acc[feature] ??= {};
      acc[feature]![item.decision.bucket] = (acc[feature]![item.decision.bucket] ?? 0) + 1;
      return acc;
    }, {}),
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/confidence", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const action = String(body.action ?? "");
  const entityId = String(body.entityId ?? "").trim();
  const feature = String(body.feature ?? "") as ConfidenceFeature;
  if (action !== "approve" || !entityId || !FEATURE_FIELDS.some((field) => field.feature === feature)) {
    return NextResponse.json({ error: "invalid_confidence_action" }, { status: 400 });
  }

  const previous = resolveConfidenceDecision({
    feature,
    score: numeric(body.score),
    evidence: {
      sourceCount: 1,
      sourceQuality: numeric(body.score) ?? undefined,
      sourceChain: ["admin_review_previous_state"],
      retailerId: typeof body.retailerId === "string" ? body.retailerId : null,
      ruleVersion: "admin_confidence_approval_v1",
    },
  });
  const approved = applyHumanApproval(previous, {
    reviewer: guard.user.email ?? guard.user.id,
  });

  return NextResponse.json({
    ok: true,
    action,
    entityId,
    feature,
    previous,
    approved,
    persistencePatch: approved.persistenceAllowed
      ? {
          target: "admin_approved_persistent_correction",
          writePolicy: "requires_explicit_admin_save",
          truthLayerWrite: "not_performed_by_confidence_route",
        }
      : null,
  });
}
