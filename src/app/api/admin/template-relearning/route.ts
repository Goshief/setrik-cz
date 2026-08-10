import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import type { ApprovedPatternMemory } from "@/lib/humanApprovedMemory";
import type { RetailerOcrTemplate } from "@/lib/ocrRescuePricing";
import {
  activeBranchTemplates,
  detectFalseRecovery,
  ingestCorrectionFeedback,
  migrateApprovedMemory,
  promoteRecoveryTemplate,
  reinforceTemplateWeek,
  rollbackFalseRecovery,
  scoreRecoveryKpis,
  type AdminCorrectionFeedback,
  type BaselinePromotionInput,
  type RecoveryLearningState,
  type TemplateBranchKey,
  type WeeklyTemplateEvidence,
} from "@/lib/templateSelfRelearning";

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asState(value: unknown): RecoveryLearningState | null {
  const body = asObject(value);
  if (!Array.isArray(body.lineage)) return null;
  return body as RecoveryLearningState;
}

function asBranch(value: unknown): TemplateBranchKey {
  const body = asObject(value);
  return {
    retailerId: String(body.retailerId ?? "unknown"),
    country: String(body.country ?? "CZ"),
    format: String(body.format ?? "standard"),
  };
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/template-relearning", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100), 1), 300);
  const retailerId = url.searchParams.get("retailer_id");

  let lineageQuery = guard.supabase
    .from("template_lineage")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (retailerId) lineageQuery = lineageQuery.eq("retailer_id", retailerId);

  const [lineageResult, kpiResult, corpusResult] = await Promise.all([
    lineageQuery,
    guard.supabase.from("recovery_confidence_history").select("*").order("captured_at", { ascending: false }).limit(limit),
    guard.supabase.from("replay_corpus_versions").select("*").order("created_at", { ascending: false }).limit(limit),
  ]);

  if (lineageResult.error) return NextResponse.json({ error: lineageResult.error.message }, { status: 500 });
  if (kpiResult.error) return NextResponse.json({ error: kpiResult.error.message }, { status: 500 });
  if (corpusResult.error) return NextResponse.json({ error: corpusResult.error.message }, { status: 500 });

  return NextResponse.json({
    source: "template_self_relearning_admin",
    lineage: lineageResult.data ?? [],
    confidenceHistory: kpiResult.data ?? [],
    replayCorpus: corpusResult.data ?? [],
    dashboard: {
      timeline: "drift_v1_recovery_v2_reinforced_v3",
      confidenceRecoveryGraph: "recovery_confidence_history",
      featureReactivationStatus: "muted_features_per_week",
      pruningTools: "weekly_zone_updates.stale_zones",
      replaySamplingControls: "replay_corpus_versions.sampled_priority",
    },
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/template-relearning", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const action = String(body.action ?? "");

  if (action === "promote") {
    const candidate = asObject(body.candidate) as RetailerOcrTemplate;
    if (!candidate.id) return NextResponse.json({ error: "invalid_candidate_template" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      result: promoteRecoveryTemplate({
        candidate,
        branch: asBranch(body.branch),
        parentTemplateId: String(body.parentTemplateId ?? "unknown"),
        nowIso: String(body.nowIso ?? new Date().toISOString()),
        shadowReplayPassed: body.shadowReplayPassed === true,
        invariantClean: body.invariantClean === true,
        falsePositiveRate: Number(body.falsePositiveRate ?? 1),
        riskyRetailer: body.riskyRetailer === true,
        adminSignoff: body.adminSignoff === null ? null : asObject(body.adminSignoff) as BaselinePromotionInput["adminSignoff"],
        oldTemplates: Array.isArray(body.oldTemplates) ? body.oldTemplates as RetailerOcrTemplate[] : [],
      }),
    });
  }

  if (action === "reinforce") {
    const state = asState(body.state);
    if (!state) return NextResponse.json({ error: "invalid_learning_state" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      state: reinforceTemplateWeek(state, asObject(body.evidence) as WeeklyTemplateEvidence),
      performancePolicy: "reinforcement_jobs_are_queued_async_not_run_on_ingest_request_path",
    });
  }

  if (action === "correction") {
    const state = asState(body.state);
    if (!state) return NextResponse.json({ error: "invalid_learning_state" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      state: ingestCorrectionFeedback(state, asObject(body.correction) as AdminCorrectionFeedback),
      truthLayerWrite: "correction_feedback_only_baseline_learning_requires_replay",
    });
  }

  if (action === "migrate-memory") {
    return NextResponse.json({
      ok: true,
      patterns: migrateApprovedMemory({
        memories: Array.isArray(body.memories) ? body.memories as ApprovedPatternMemory[] : [],
        fromTemplateVersion: String(body.fromTemplateVersion ?? ""),
        toTemplateVersion: String(body.toTemplateVersion ?? ""),
        compatibleFingerprintHashes: Array.isArray(body.compatibleFingerprintHashes) ? body.compatibleFingerprintHashes.map(String) : [],
      }),
    });
  }

  if (action === "health") {
    const state = asState(body.state);
    const templateId = String(body.templateId ?? "");
    if (!state || !templateId) return NextResponse.json({ error: "invalid_health_request" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      kpis: scoreRecoveryKpis(state, templateId),
      falseRecovery: detectFalseRecovery(state, templateId),
      activeBranchTemplates: activeBranchTemplates(state, asBranch(body.branch)),
    });
  }

  if (action === "rollback") {
    const state = asState(body.state);
    const templateId = String(body.templateId ?? "");
    if (!state || !templateId) return NextResponse.json({ error: "invalid_rollback_request" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      state: rollbackFalseRecovery(state, templateId, String(body.nowIso ?? new Date().toISOString())),
    });
  }

  return NextResponse.json({ error: "invalid_template_relearning_action" }, { status: 400 });
}
