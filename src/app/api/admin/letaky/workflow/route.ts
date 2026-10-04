import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import {
  applyLeafletRestore,
  archiveStatusIfExpired,
  canTransitionLeaflet,
  diffLeafletSnapshots,
  leafletSnapshotFromRow,
  parseLeafletPublicationState,
  processingStatusForPublication,
  type LeafletChangeGroup,
  type LeafletSnapshot,
} from "@/lib/leafletPublication";
import { requireAdminCapability } from "@/lib/requireAdminCapability";
import { todayYmdInPrague } from "@/lib/pragueDate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AuditRow = {
  id: string;
  field_group: LeafletChangeGroup;
  previous_payload: Record<string, unknown> | null;
  action: string;
  actor_email: string | null;
  created_at: string;
};

function snapshotUpdate(snapshot: LeafletSnapshot) {
  return {
    filename: `${snapshot.title}.pdf`,
    retailer_id: snapshot.retailerId,
    editorial_summary: snapshot.summary,
    location_label: snapshot.locationLabel,
    valid_from: snapshot.validFrom,
    valid_to: snapshot.validTo,
    publication_status: snapshot.publicationStatus,
    processing_status: processingStatusForPublication(snapshot.publicationStatus),
    linked_offer_ids: snapshot.linkedOfferIds,
    storage_path: snapshot.storagePath,
    source_url: snapshot.sourceUrl,
    cover_storage_path: snapshot.coverPath,
  };
}

async function loadSnapshot(
  supabase: { rpc: (fn: string, args: { target: string }) => PromiseLike<{ data: unknown; error: { message?: string } | null }> },
  id: string,
) {
  const existingResult = await supabase.rpc("admin_get_leaflet_document", { target: id });
  const existing = Array.isArray(existingResult.data) ? existingResult.data[0] as Record<string, unknown> | undefined : undefined;
  if (existingResult.error || !existing) return null;
  return leafletSnapshotFromRow(existing);
}

export async function GET(request: Request) {
  const guard = await requireAdminCapability("/api/admin/letaky/workflow", request, "leaflets.write");
  if (!guard.ok) return guard.response;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!isLeafletDocumentId(id)) return NextResponse.json({ error: "Neplatný leták." }, { status: 400 });
  const history = await guard.supabase
    .from("leaflet_change_audit")
    .select("id,field_group,previous_payload,next_payload,action,actor_email,created_at")
    .eq("leaflet_id", id)
    .order("created_at", { ascending: false })
    .limit(30);
  if (history.error) {
    return NextResponse.json({ history: [], unavailable: true });
  }
  return NextResponse.json({ history: history.data ?? [] });
}

export async function POST(request: Request) {
  let body: {
    id?: string;
    action?: "transition" | "restore" | "archive_expired";
    publicationStatus?: string;
    auditId?: string;
  };
  try {
    body = await request.json() as typeof body;
  } catch {
    return NextResponse.json({ error: "Požadavek se nepodařilo přečíst." }, { status: 400 });
  }

  const capability = body.action === "restore" ? "history.restore" : "leaflets.publish";
  const guard = await requireAdminCapability("/api/admin/letaky/workflow", request, capability);
  if (!guard.ok) return guard.response;

  if (body.action === "archive_expired") {
    const listed = await guard.supabase.rpc("admin_list_leaflet_documents");
    if (listed.error || !Array.isArray(listed.data)) {
      return NextResponse.json({ error: "Letáky se nepodařilo načíst." }, { status: 503 });
    }
    const today = todayYmdInPrague();
    let archived = 0;
    for (const row of listed.data) {
      if (!row || typeof row !== "object") continue;
      const snapshot = leafletSnapshotFromRow(row as Record<string, unknown>);
      const nextStatus = archiveStatusIfExpired(snapshot.publicationStatus, snapshot.validTo, today);
      if (nextStatus === snapshot.publicationStatus) continue;
      const id = String((row as { id?: string }).id ?? "");
      if (!isLeafletDocumentId(id)) continue;
      const next = { ...snapshot, publicationStatus: nextStatus };
      const updated = await guard.supabase.from("leaflet_documents").update(snapshotUpdate(next)).eq("id", id);
      if (updated.error) continue;
      archived += 1;
      await guard.supabase.from("leaflet_change_audit").insert({
        leaflet_id: id,
        action: "archive_expired",
        field_group: "publication",
        previous_payload: { publicationStatus: snapshot.publicationStatus },
        next_payload: { publicationStatus: nextStatus },
        actor_user_id: guard.user.id,
        actor_email: guard.user.email ?? null,
      });
    }
    return NextResponse.json({ ok: true, archived });
  }

  const id = body.id ?? "";
  if (!isLeafletDocumentId(id)) return NextResponse.json({ error: "Neplatný leták." }, { status: 400 });
  const current = await loadSnapshot(guard.supabase, id);
  if (!current) return NextResponse.json({ error: "Leták už v administraci není." }, { status: 404 });

  let next: LeafletSnapshot;
  let action: string;
  if (body.action === "transition") {
    const status = parseLeafletPublicationState(body.publicationStatus);
    if (!status) return NextResponse.json({ error: "Neplatný stav publikace." }, { status: 400 });
    if (!canTransitionLeaflet(current.publicationStatus, status)) {
      return NextResponse.json({ error: "Na tenhle stav se z aktuálního letáku přejít nedá." }, { status: 409 });
    }
    next = { ...current, publicationStatus: status };
    action = "transition";
  } else if (body.action === "restore") {
    const auditId = body.auditId ?? "";
    if (!isLeafletDocumentId(auditId)) return NextResponse.json({ error: "Neplatná verze historie." }, { status: 400 });
    const audit = await guard.supabase
      .from("leaflet_change_audit")
      .select("id,field_group,previous_payload,action,actor_email,created_at")
      .eq("id", auditId)
      .eq("leaflet_id", id)
      .maybeSingle();
    const entry = audit.data as AuditRow | null;
    if (audit.error || !entry?.previous_payload) {
      return NextResponse.json({ error: "Vybranou verzi se nepodařilo načíst." }, { status: 404 });
    }
    const restored = applyLeafletRestore(current, entry.field_group, entry.previous_payload);
    if (!restored.ok) return NextResponse.json({ error: restored.error }, { status: 409 });
    next = restored.snapshot;
    action = "restore";
  } else {
    return NextResponse.json({ error: "Neznámá operace." }, { status: 400 });
  }

  const changes = diffLeafletSnapshots(current, next);
  const updated = await guard.supabase.from("leaflet_documents").update(snapshotUpdate(next)).eq("id", id);
  if (updated.error) {
    return NextResponse.json({ error: "Stav letáku se nepodařilo uložit. Zkontrolujte, že je zapnutá migrace P0." }, { status: 503 });
  }
  if (changes.length) {
    const audit = await guard.supabase.from("leaflet_change_audit").insert(changes.map((change) => ({
      leaflet_id: id,
      action,
      field_group: change.group,
      previous_payload: change.previous,
      next_payload: change.next,
      actor_user_id: guard.user.id,
      actor_email: guard.user.email ?? null,
    })));
    if (audit.error) {
      return NextResponse.json({ ok: true, auditStored: false, publicationStatus: next.publicationStatus });
    }
  }
  return NextResponse.json({ ok: true, auditStored: true, publicationStatus: next.publicationStatus });
}
