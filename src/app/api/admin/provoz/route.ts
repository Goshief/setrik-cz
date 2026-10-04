import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminChange } from "@/lib/adminChangeLog";
import {
  leafletIssues,
  leafletPublication,
  parseOfferCorrection,
  processingStatusForPublication,
  type LeafletPublication,
} from "@/lib/adminP0";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { upsertOfferAdminOverride } from "@/lib/offerAdminOverrides";
import { upsertProductEditorialOverride } from "@/lib/offerEditorial";
import { todayYmdInPrague } from "@/lib/pragueDate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function dayText(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 10) : "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/provoz", request);
  if (!guard.ok) return guard.response;
  const today = todayYmdInPrague();
  const listed = await guard.supabase.rpc("admin_list_leaflet_documents");
  if (listed.error || !Array.isArray(listed.data)) {
    return NextResponse.json({ error: "Provozní data se nepodařilo načíst." }, { status: 503 });
  }

  const leaflets = listed.data.flatMap((row) => {
    const item = asRecord(row);
    if (!item) return [];
    const id = typeof item.id === "string" ? item.id : "";
    const retailerId = typeof item.retailer_id === "string" ? item.retailer_id : "";
    const validFrom = dayText(item.valid_from);
    const validTo = dayText(item.valid_to);
    if (!id || !retailerId || !validFrom || !validTo) return [];
    const filename = typeof item.filename === "string" ? item.filename : "";
    const processingStatus = typeof item.processing_status === "string" ? item.processing_status : null;
    return [{
      id,
      retailerId,
      title: filename.replace(/\.pdf$/i, "") || "Leták",
      validFrom,
      validTo,
      publication: leafletPublication(processingStatus),
      hasCover: item.has_cover === true,
      hasPdfFile: item.has_pdf_file === true,
      processingStatus,
    }];
  });

  const changesResult = await guard.supabase
    .from("admin_change_log")
    .select("id, actor_email, entity_type, entity_id, action, created_at, reverted_at")
    .order("created_at", { ascending: false })
    .limit(20);
  const changes = Array.isArray(changesResult.data)
    ? changesResult.data.flatMap((row) => {
        const item = asRecord(row);
        if (!item || typeof item.id !== "string") return [];
        return [{
          id: item.id,
          actorEmail: typeof item.actor_email === "string" ? item.actor_email : null,
          entityType: typeof item.entity_type === "string" ? item.entity_type : "",
          entityId: typeof item.entity_id === "string" ? item.entity_id : "",
          action: typeof item.action === "string" ? item.action : "",
          createdAt: typeof item.created_at === "string" ? item.created_at : "",
          revertedAt: typeof item.reverted_at === "string" ? item.reverted_at : null,
        }];
      })
    : [];

  return NextResponse.json({
    today,
    leaflets,
    issues: leafletIssues(leaflets, today),
    changes,
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/provoz", request);
  if (!guard.ok) return guard.response;
  const body = asRecord(await request.json().catch(() => null));
  const action = typeof body?.action === "string" ? body.action : "";
  if (action === "set-leaflet-status") return setLeafletStatus(guard, body);
  if (action === "correct-offer") return correctOffer(guard, body);
  if (action === "revert") return revertChange(guard, body);
  return NextResponse.json({ error: "Neznámá akce." }, { status: 400 });
}

type Guard = Extract<Awaited<ReturnType<typeof requireAdminApi>>, { ok: true }>;

async function setLeafletStatus(guard: Guard, body: Record<string, unknown> | null) {
  const id = typeof body?.id === "string" ? body.id : "";
  const publication = body?.publication;
  if (!isLeafletDocumentId(id) || (publication !== "draft" && publication !== "published" && publication !== "archived")) {
    return NextResponse.json({ error: "Vyber leták a stav publikace." }, { status: 400 });
  }
  const existing = await guard.supabase.rpc("admin_get_leaflet_document", { target: id });
  const row = asRecord(Array.isArray(existing.data) ? existing.data[0] : null);
  if (existing.error || !row) return NextResponse.json({ error: "Leták už v administraci není." }, { status: 404 });
  const before = {
    processing_status: row.processing_status ?? null,
    filename: row.filename ?? null,
    retailer_id: row.retailer_id ?? null,
    valid_from: row.valid_from ?? null,
    valid_to: row.valid_to ?? null,
  };
  const nextStatus = processingStatusForPublication(publication as LeafletPublication);
  const updated = await guard.supabase.from("leaflet_documents").update({ processing_status: nextStatus }).eq("id", id);
  if (updated.error) return NextResponse.json({ error: "Stav letáku se nepodařilo uložit." }, { status: 502 });
  const changeId = await recordAdminChange(guard.supabase, {
    actorEmail: guard.user.email ?? null,
    entityType: "leaflet",
    entityId: id,
    action: `publication:${publication}`,
    beforeValue: before,
    afterValue: { ...before, processing_status: nextStatus },
  });
  return NextResponse.json({ ok: true, changeId });
}

async function correctOffer(guard: Guard, body: Record<string, unknown> | null) {
  const parsed = parseOfferCorrection({
    offerId: typeof body?.offerId === "string" ? body.offerId : "",
    title: typeof body?.title === "string" ? body.title : "",
    price: typeof body?.price === "string" || typeof body?.price === "number" ? String(body.price) : "",
    validFrom: typeof body?.validFrom === "string" ? body.validFrom : "",
    validTo: typeof body?.validTo === "string" ? body.validTo : "",
  });
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const entityKey = `offer:${parsed.offerId}`;
  const existing = await guard.supabase
    .from("product_editorial_overrides")
    .select("admin_override_payload")
    .eq("entity_key", entityKey)
    .maybeSingle();
  if (existing.error) return NextResponse.json({ error: "Původní nabídku se nepodařilo načíst." }, { status: 502 });
  const before = asRecord(existing.data?.admin_override_payload) ?? {};
  const after = {
    ...before,
    title: parsed.title,
    price: parsed.price,
    current_price: parsed.price,
    valid_from: parsed.validFrom,
    valid_to: parsed.validTo,
  };
  await upsertProductEditorialOverride({
    entityKey,
    entityKeyType: "offer_id",
    action: "override",
    payload: after,
    actorEmail: guard.user.email ?? null,
  });
  await upsertOfferAdminOverride({
    offerId: parsed.offerId,
    entityKey,
    imageUrl: null,
    title: parsed.title,
    price: parsed.price,
    badge: null,
    featured: null,
  });
  const changeId = await recordAdminChange(guard.supabase, {
    actorEmail: guard.user.email ?? null,
    entityType: "offer",
    entityId: parsed.offerId,
    action: "correct-offer",
    beforeValue: before,
    afterValue: after,
  });
  return NextResponse.json({ ok: true, changeId });
}

async function revertChange(guard: Guard, body: Record<string, unknown> | null) {
  const changeId = typeof body?.changeId === "string" ? body.changeId : "";
  if (!/^[0-9a-f-]{36}$/i.test(changeId)) return NextResponse.json({ error: "Vyber změnu k vrácení." }, { status: 400 });
  const loaded = await guard.supabase
    .from("admin_change_log")
    .select("id, entity_type, entity_id, before_value, reverted_at")
    .eq("id", changeId)
    .maybeSingle();
  const row = asRecord(loaded.data);
  if (loaded.error || !row) return NextResponse.json({ error: "Změna v historii není." }, { status: 404 });
  if (row.reverted_at) return NextResponse.json({ error: "Tahle změna už je vrácená." }, { status: 409 });
  const before = asRecord(row.before_value) ?? {};
  const entityId = typeof row.entity_id === "string" ? row.entity_id : "";
  if (row.entity_type === "leaflet") {
    if (!isLeafletDocumentId(entityId)) return NextResponse.json({ error: "Leták k vrácení je neplatný." }, { status: 400 });
    const restored = await guard.supabase.from("leaflet_documents").update({
      processing_status: before.processing_status ?? "downloaded",
      filename: before.filename ?? null,
      retailer_id: before.retailer_id,
      valid_from: before.valid_from,
      valid_to: before.valid_to,
    }).eq("id", entityId);
    if (restored.error) return NextResponse.json({ error: "Leták se nepodařilo vrátit." }, { status: 502 });
  } else if (row.entity_type === "offer") {
    await upsertProductEditorialOverride({
      entityKey: `offer:${entityId}`,
      entityKeyType: "offer_id",
      action: "override",
      payload: before,
      actorEmail: guard.user.email ?? null,
    });
  } else {
    return NextResponse.json({ error: "Tenhle typ změny ještě nejde vrátit." }, { status: 400 });
  }
  const marked = await guard.supabase.from("admin_change_log").update({ reverted_at: new Date().toISOString() }).eq("id", changeId);
  if (marked.error) return NextResponse.json({ error: "Změna je vrácená, ale záznam se nepodařilo uzavřít." }, { status: 502 });
  return NextResponse.json({ ok: true });
}
