import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminChange } from "@/lib/adminChangeLog";
import {
  leafletIssues,
  leafletPublication,
  parseOfferCorrection,
  parseOfferExtras,
  processingStatusForPublication,
  type LeafletPublication,
} from "@/lib/adminP0";
import { parseAdminUserId, parseBranchPatch, promoRestorePatch } from "@/lib/adminCommand";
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

  const offersResult = await guard.supabase
    .from("offers_raw")
    .select("id, store_id, extracted_name, price_total, valid_from, valid_to")
    .order("id", { ascending: false })
    .limit(25);
  const offers = Array.isArray(offersResult.data)
    ? offersResult.data.flatMap((row) => {
        const item = asRecord(row);
        if (!item || item.id == null) return [];
        return [{
          id: String(item.id),
          storeId: typeof item.store_id === "string" ? item.store_id : "",
          name: typeof item.extracted_name === "string" && item.extracted_name.trim() ? item.extracted_name.trim() : "Bez názvu",
          price: item.price_total == null ? "" : String(item.price_total),
          validFrom: dayText(item.valid_from),
          validTo: dayText(item.valid_to),
        }];
      })
    : [];

  return NextResponse.json({
    today,
    leaflets,
    offers,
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
  const extras = parseOfferExtras({ description: body?.description, imageUrl: body?.imageUrl });
  if (!extras.ok) return NextResponse.json({ error: extras.error }, { status: 400 });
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
    ...(extras.description ? { card_hint: extras.description } : {}),
    ...(extras.imageUrl ? { image_url: extras.imageUrl, alt_text: parsed.title } : {}),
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
    imageUrl: extras.imageUrl,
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
    .select("id, entity_type, entity_id, action, before_value, reverted_at")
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
  } else if (row.entity_type === "branch") {
    const restored = await restoreBranch(guard, entityId, before);
    if (restored) return restored;
  } else if (row.entity_type === "admin") {
    const restored = await restoreAdmin(guard, entityId, typeof row.action === "string" ? row.action : "");
    if (restored) return restored;
  } else if (row.entity_type === "promo") {
    const restored = await restorePromo(guard, entityId, before);
    if (restored) return restored;
  } else {
    return NextResponse.json({ error: "Tenhle typ změny ještě nejde vrátit." }, { status: 400 });
  }
  const marked = await guard.supabase.from("admin_change_log").update({ reverted_at: new Date().toISOString() }).eq("id", changeId);
  if (marked.error) return NextResponse.json({ error: "Změna je vrácená, ale záznam se nepodařilo uzavřít." }, { status: 502 });
  return NextResponse.json({ ok: true });
}

async function restoreBranch(guard: Guard, entityId: string, before: Record<string, unknown>) {
  const parsed = parseBranchPatch({
    id: entityId,
    branchName: before.branch_name,
    addressLine: before.address_line ?? "",
    city: before.city,
    phone: before.phone ?? "",
    isActive: before.is_active,
  });
  if (!parsed.ok) return NextResponse.json({ error: "Předchozí údaje prodejny v záznamu nejsou." }, { status: 400 });
  const updated = await guard.supabase.from("store_branches").update({
    branch_name: parsed.patch.branchName,
    address_line: parsed.patch.addressLine,
    city: parsed.patch.city,
    phone: parsed.patch.phone || null,
    is_active: parsed.patch.isActive,
    updated_at: new Date().toISOString(),
  }).eq("id", parsed.patch.id);
  if (updated.error) return NextResponse.json({ error: "Prodejnu se nepodařilo vrátit." }, { status: 502 });
  return null;
}

async function restoreAdmin(guard: Guard, entityId: string, action: string) {
  const parsed = parseAdminUserId(entityId);
  if (!parsed.ok) return NextResponse.json({ error: "Účet k vrácení je neplatný." }, { status: 400 });
  if (action === "grant-admin") {
    if (parsed.userId === guard.user.id) return NextResponse.json({ error: "Vlastní přístup si tady neodeberete." }, { status: 400 });
    const existing = await guard.supabase.from("admin_users").select("user_id", { count: "exact", head: true });
    if (existing.error || (existing.count ?? 0) <= 1) {
      return NextResponse.json({ error: "Posledního správce nelze odebrat." }, { status: 400 });
    }
    const removed = await guard.supabase.from("admin_users").delete().eq("user_id", parsed.userId);
    if (removed.error) return NextResponse.json({ error: "Přístup správce se nepodařilo vrátit." }, { status: 502 });
    return null;
  }
  if (action === "revoke-admin") {
    const inserted = await guard.supabase.from("admin_users").upsert({ user_id: parsed.userId }, { onConflict: "user_id" });
    if (inserted.error) return NextResponse.json({ error: "Přístup správce se nepodařilo vrátit." }, { status: 502 });
    return null;
  }
  return NextResponse.json({ error: "Tenhle typ změny ještě nejde vrátit." }, { status: 400 });
}

async function restorePromo(guard: Guard, entityId: string, before: Record<string, unknown>) {
  if (entityId === "policy") {
    const patch = promoRestorePatch(before);
    if (!patch) return NextResponse.json({ error: "Předchozí pravidlo odznaku v záznamu není." }, { status: 400 });
    const updated = await guard.supabase.from("ai_promo_badge_policy").update({
      ...patch,
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    if (updated.error) return NextResponse.json({ error: "Odznaky se nepodařilo vrátit." }, { status: 502 });
    return null;
  }
  if (!("badge_disabled" in before)) {
    return NextResponse.json({ error: "Předchozí odznak nabídky v záznamu není." }, { status: 400 });
  }
  const entityKey = `offer:${entityId}`;
  const existing = await guard.supabase
    .from("product_editorial_overrides")
    .select("admin_override_payload")
    .eq("entity_key", entityKey)
    .maybeSingle();
  if (existing.error) return NextResponse.json({ error: "Odznak nabídky se nepodařilo načíst." }, { status: 502 });
  const current = asRecord(existing.data?.admin_override_payload) ?? {};
  await upsertProductEditorialOverride({
    entityKey,
    entityKeyType: "offer_id",
    action: "override",
    payload: { ...current, badge_disabled: before.badge_disabled === true },
    actorEmail: guard.user.email ?? null,
  });
  return null;
}
