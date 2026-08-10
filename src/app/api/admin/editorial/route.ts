import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  diffProductEditorialPayload,
  listProductEditorialHistory,
  loadReviewQueue,
  resolveEditorialImportConflict,
  rollbackProductEditorialOverride,
  searchEditorialRecords,
  upsertProductEditorialOverride,
  upsertProductMatchingRule,
  upsertProductTermRule,
} from "@/lib/offerEditorial";

function revalidateEditorialPaths() {
  revalidatePath("/");
  revalidatePath("/hledani");
  revalidatePath("/prehled");
  revalidatePath("/mapa");
  revalidatePath("/moznosti-reseni");
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/editorial", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const queueType = url.searchParams.get("queueType") ?? undefined;
  const q = url.searchParams.get("q")?.trim() ?? "";
  const entityKey = url.searchParams.get("entityKey");
  const mode = url.searchParams.get("mode");
  if (q) {
    const results = await searchEditorialRecords(q);
    return NextResponse.json(results);
  }
  if (entityKey && mode === "history") {
    const history = await listProductEditorialHistory(entityKey, 50);
    return NextResponse.json(history);
  }
  if (entityKey && mode === "diff") {
    const history = await listProductEditorialHistory(entityKey, 2);
    const current = history[0] ?? null;
    const previous = history[1] ?? null;
    return NextResponse.json(
      diffProductEditorialPayload(
        (previous?.next_payload ?? null) as Record<string, unknown> | null,
        (current?.next_payload ?? null) as Record<string, unknown> | null,
      ),
    );
  }
  const queue = await loadReviewQueue(queueType);
  return NextResponse.json(queue);
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/editorial", request);
  if (!guard.ok) return guard.response;

  const body = (await request.json()) as
    | {
        kind: "override";
        entityKey: string;
        entityKeyType?: string;
        action?: "draft" | "override" | "publish";
        payload: Record<string, unknown>;
        adminLockAi?: boolean;
        idempotencyKey?: string;
      }
    | {
        kind: "term_rule";
        canonicalTerm: string;
        term: string;
        ruleType: "synonym" | "negative_alias" | "search_keyword";
        explanation?: string | null;
      }
    | {
        kind: "matching_rule";
        leftTerm: string;
        rightTerm: string;
        polarity: "positive" | "negative";
        explanation: string;
        adminOverride?: boolean;
      }
    | {
        kind: "rollback";
        entityKey: string;
        auditId?: string;
      }
    | {
        kind: "resolve_conflict";
        queueItemId: string;
        entityKey?: string;
        resolution: "keep_override" | "accept_import";
      };

  if (body.kind === "override") {
    try {
      await upsertProductEditorialOverride({
        entityKey: body.entityKey,
        entityKeyType: body.entityKeyType,
        action: body.action ?? "override",
        payload: body.payload,
        adminLockAi: body.adminLockAi,
        actorUserId: guard.user.id,
        actorEmail: guard.user.email ?? null,
        idempotencyKey:
          body.idempotencyKey ??
          request.headers.get("Idempotency-Key") ??
          request.headers.get("X-Idempotency-Key"),
        correlationId: guard.correlationId,
      });
      revalidateEditorialPaths();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (
        message.startsWith("Featured placement validation failed:") ||
        message.startsWith("Sponsored placement validation failed:") ||
        message.startsWith("Featured placement target")
      ) {
        return NextResponse.json({ error: message }, { status: 400 });
      }
      throw error;
    }
  } else if (body.kind === "term_rule") {
    await upsertProductTermRule({
      canonicalTerm: body.canonicalTerm,
      term: body.term,
      ruleType: body.ruleType,
      explanation: body.explanation ?? null,
      actorUserId: guard.user.id,
    });
  } else if (body.kind === "matching_rule") {
    await upsertProductMatchingRule({
      leftTerm: body.leftTerm,
      rightTerm: body.rightTerm,
      polarity: body.polarity,
      explanation: body.explanation,
      adminOverride: body.adminOverride,
      actorUserId: guard.user.id,
    });
    revalidateEditorialPaths();
  } else if (body.kind === "rollback") {
    const result = await rollbackProductEditorialOverride({
      entityKey: body.entityKey,
      auditId: body.auditId ?? null,
      actorUserId: guard.user.id,
      actorEmail: guard.user.email ?? null,
    });
    revalidateEditorialPaths();
    return NextResponse.json({ ok: true, restoredPayload: result.restoredPayload });
  } else if (body.kind === "resolve_conflict") {
    const result = await resolveEditorialImportConflict({
      queueItemId: body.queueItemId,
      entityKey: body.entityKey ?? null,
      resolution: body.resolution,
      actorUserId: guard.user.id,
      actorEmail: guard.user.email ?? null,
    });
    revalidateEditorialPaths();
    return NextResponse.json({ ok: true, ...result });
  } else {
    return NextResponse.json({ error: "Unsupported editorial command" }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
