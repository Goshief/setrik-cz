import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { AdminAuditLog } from "@/lib/admin-audit-logger";
import {
  ContentConflictError,
  ContentValidationError,
  diffContentValues,
  listContentHistory,
  listContentRegistryEntries,
  normalizeContentKeywordInput,
  rollbackContentEntry,
  setContentSeo,
  upsertContentEntry,
} from "@/lib/content";

function revalidateEditorialPaths() {
  revalidatePath("/");
  revalidatePath("/hledani");
  revalidatePath("/prehled");
  revalidatePath("/mapa");
  revalidatePath("/moznosti-reseni");
  revalidatePath("/podminky");
  revalidatePath("/akce");
  revalidatePath("/muj-nakupni-seznam");
  revalidatePath("/plan-nakupu");
  revalidatePath("/zrnka");
}

function errorResponse(error: unknown) {
  if (error instanceof ContentValidationError) {
    return NextResponse.json(
      { error: error.message, fieldErrors: error.fieldErrors },
      { status: error.status },
    );
  }
  if (error instanceof ContentConflictError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : "Operace se nezdařila.";
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/content", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const contentKey = url.searchParams.get("contentKey");
  const mode = url.searchParams.get("mode");
  const preview = url.searchParams.get("preview") === "1";

  if (contentKey && mode === "history") {
    try {
      const history = await listContentHistory(contentKey);
      return NextResponse.json(history);
    } catch (error) {
      return errorResponse(error);
    }
  }

  if (contentKey && mode === "diff") {
    try {
      const history = await listContentHistory(contentKey, 2);
      const current = history[0] ?? null;
      const previous = history[1] ?? null;
      return NextResponse.json(
        diffContentValues(previous?.next_value ?? null, current?.next_value ?? null),
      );
    } catch (error) {
      return errorResponse(error);
    }
  }

  const listed = await listContentRegistryEntries({ preview });
  return NextResponse.json({
    entries: listed.entries,
    unavailable: listed.unavailable,
    errorMessage: listed.errorMessage,
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/content", request);
  if (!guard.ok) return guard.response;

  let body: {
    contentKey?: string;
    action?: "draft" | "override" | "publish" | "seo" | "rollback";
    value?: string;
    auditId?: string;
    seoTitle?: string;
    seoDescription?: string;
    seoKeywords?: string[] | string;
    searchKeywords?: string[] | string;
    expectedUpdatedAt?: string | null;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Neplatné JSON tělo požadavku." }, { status: 400 });
  }

  if (!body.contentKey || !body.action) {
    return NextResponse.json(
      { error: "Vyžadovány jsou contentKey a action.", fieldErrors: { contentKey: "Vyberte položku obsahu.", action: "Zvolte akci." } },
      { status: 400 },
    );
  }

  try {
    if (body.action === "seo") {
      const result = await setContentSeo({
        contentKey: body.contentKey,
        seoTitle: body.seoTitle ?? null,
        seoDescription: body.seoDescription ?? null,
        seoKeywords: normalizeContentKeywordInput(body.seoKeywords),
        searchKeywords: normalizeContentKeywordInput(body.searchKeywords),
        actorUserId: guard.user.id,
        actorEmail: guard.user.email ?? null,
        expectedUpdatedAt: body.expectedUpdatedAt,
      });
      revalidateEditorialPaths();
      void AdminAuditLog.logMutation({
        actorId: guard.user.id,
        actorEmail: guard.user.email,
        action: body.action,
        entityType: "content_entry",
        entityId: body.contentKey,
        endpoint: "/api/admin/content",
        correlationId: guard.correlationId,
      });
      return NextResponse.json({ ok: true, updatedAt: result.updatedAt });
    }

    if (body.action === "rollback") {
      const result = await rollbackContentEntry({
        contentKey: body.contentKey,
        auditId: body.auditId ?? null,
        actorUserId: guard.user.id,
        actorEmail: guard.user.email ?? null,
        expectedUpdatedAt: body.expectedUpdatedAt,
      });
      revalidateEditorialPaths();
      void AdminAuditLog.logMutation({
        actorId: guard.user.id,
        actorEmail: guard.user.email,
        action: "rollback",
        entityType: "content_entry",
        entityId: body.contentKey,
        endpoint: "/api/admin/content",
        correlationId: guard.correlationId,
      });
      return NextResponse.json({
        ok: true,
        restoredValue: result.restoredValue,
        updatedAt: result.updatedAt,
      });
    }

    const result = await upsertContentEntry({
      contentKey: body.contentKey,
      action: body.action,
      value: body.value ?? "",
      actorUserId: guard.user.id,
      actorEmail: guard.user.email ?? null,
      expectedUpdatedAt: body.expectedUpdatedAt,
    });
    if (body.action !== "draft") {
      revalidateEditorialPaths();
    }
    void AdminAuditLog.logMutation({
      actorId: guard.user.id,
      actorEmail: guard.user.email,
      action: body.action,
      entityType: "content_entry",
      entityId: body.contentKey,
      endpoint: "/api/admin/content",
      correlationId: guard.correlationId,
    });
    return NextResponse.json({ ok: true, updatedAt: result.updatedAt });
  } catch (error) {
    return errorResponse(error);
  }
}
