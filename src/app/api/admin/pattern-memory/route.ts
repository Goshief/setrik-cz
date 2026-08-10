import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  approvePatternMemory,
  detectPatternDrift,
  matchApprovedPattern,
  replayValidatePattern,
  rollbackPattern,
  simulateBlastRadius,
  summarizePatternDebt,
  type ApprovedPatternMemory,
  type MemoryFeature,
  type PatternScope,
  type PatternSourceCase,
} from "@/lib/humanApprovedMemory";

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asSource(value: unknown): PatternSourceCase | null {
  const body = asObject(value);
  const id = String(body.id ?? "").trim();
  if (!id) return null;
  return body as PatternSourceCase;
}

function asPattern(value: unknown): ApprovedPatternMemory | null {
  const body = asObject(value);
  const id = String(body.id ?? "").trim();
  if (!id || !body.fingerprint || !body.scope || !body.approval) return null;
  return body as ApprovedPatternMemory;
}

function validFeature(value: unknown): value is MemoryFeature {
  return ["pricing", "ocr_pairing", "promo_badge", "family_alias", "taxonomy"].includes(String(value));
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/pattern-memory", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 250), 1), 500);

  const { data, error } = await guard.supabase
    .from("approved_pattern_memory")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const patterns = (data ?? []).map((row) => ({
    id: row.id,
    feature: row.feature,
    status: row.status,
    fingerprint: row.fingerprint,
    scope: row.scope,
    approval: row.approval,
    confidencePrior: Number(row.confidence_prior),
    similarityThreshold: Number(row.similarity_threshold),
    expiresAt: row.expires_at,
    decayHalfLifeDays: Number(row.decay_half_life_days),
    retailerTemplateVersion: row.retailer_template_version,
    effect: row.effect,
    successEvidence: row.success_evidence,
    version: Number(row.version),
    parentPatternId: row.parent_pattern_id,
    createdAt: row.created_at,
    disabledAt: row.disabled_at,
    disabledBy: row.disabled_by,
    rollbackOf: row.rollback_of,
  })) as ApprovedPatternMemory[];

  return NextResponse.json({
    source: "human_approved_pattern_memory",
    total: patterns.length,
    stale: detectPatternDrift(patterns, new Date().toISOString()),
    debt: summarizePatternDebt(patterns),
    patterns,
    userFacingTrustPolicy: "internal_prior_only_no_public_human_verified_claim",
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/pattern-memory", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const action = String(body.action ?? "");
  if (action === "preview") {
    const source = asSource(body.source);
    if (!source) return NextResponse.json({ error: "invalid_source_case" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      preview: simulateBlastRadius({
        candidate: source,
        futureCases: Array.isArray(body.futureCases) ? body.futureCases as PatternSourceCase[] : [],
        scope: asObject(body.scope) as PatternScope,
      }),
    });
  }

  if (action === "approve") {
    const source = asSource(body.source);
    if (!source || !validFeature(body.feature)) return NextResponse.json({ error: "invalid_approval" }, { status: 400 });
    const pattern = approvePatternMemory({
      source,
      feature: body.feature,
      approvedBy: guard.user.email ?? guard.user.id,
      secondApprovedBy: typeof body.secondApprovedBy === "string" ? body.secondApprovedBy : null,
      reason: String(body.reason ?? ""),
      effect: asObject(body.effect),
      scope: asObject(body.scope) as PatternScope,
      linkedRejectedAlternativeIds: Array.isArray(body.linkedRejectedAlternativeIds) ? body.linkedRejectedAlternativeIds.map(String) : [],
    });
    return NextResponse.json({
      ok: true,
      pattern,
      persistencePolicy: "route_returns_reviewed_memory_contract_db_insert_is_explicit_admin_workflow_step",
    });
  }

  if (action === "match") {
    const source = asSource(body.source);
    if (!source) return NextResponse.json({ error: "invalid_match" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      decision: matchApprovedPattern({
        source,
        patterns: Array.isArray(body.patterns) ? body.patterns as ApprovedPatternMemory[] : [],
      }),
    });
  }

  if (action === "replay") {
    const pattern = asPattern(body.pattern);
    if (!pattern) return NextResponse.json({ error: "invalid_pattern" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      replay: replayValidatePattern({
        pattern,
        historicalCases: Array.isArray(body.historicalCases) ? body.historicalCases as PatternSourceCase[] : [],
        expectedPositiveIds: Array.isArray(body.expectedPositiveIds) ? body.expectedPositiveIds.map(String) : [],
      }),
    });
  }

  if (action === "rollback") {
    const pattern = asPattern(body.pattern);
    if (!pattern) return NextResponse.json({ error: "invalid_pattern" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      rollback: rollbackPattern({
        pattern,
        rolledBackBy: guard.user.email ?? guard.user.id,
        reason: String(body.reason ?? "admin_rollback"),
        descendants: Array.isArray(body.descendants) ? body.descendants as Array<{ id: string; patternId: string; appliedEffect: Record<string, unknown> }> : [],
      }),
    });
  }

  return NextResponse.json({ error: "invalid_pattern_memory_action" }, { status: 400 });
}
