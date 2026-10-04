import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminChange } from "@/lib/adminChangeLog";
import { parseAdminUserId, parseBranchPatch, seoGapLabel } from "@/lib/adminCommand";
import { leafletIssues, leafletPublication } from "@/lib/adminP0";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import { getRecentImportsWithCounts } from "@/lib/importHistory";
import type { OfferRow } from "@/lib/offerDisplay";
import { todayYmdInPrague } from "@/lib/pragueDate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/centrum", request);
  if (!guard.ok) return guard.response;
  const warnings: string[] = [];
  const today = todayYmdInPrague();
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase().replace(/[^a-z0-9áčďéěíňóřšťúůýž -]/gi, "").slice(0, 40);

  const leafletsResult = await guard.supabase.rpc("admin_list_leaflet_documents");
  const leaflets = Array.isArray(leafletsResult.data)
    ? leafletsResult.data.flatMap((row) => {
        const item = asRecord(row);
        if (!item || typeof item.id !== "string") return [];
        const validFrom = text(item.valid_from).slice(0, 10);
        const validTo = text(item.valid_to).slice(0, 10);
        return [{
          id: item.id,
          retailerId: text(item.retailer_id),
          title: text(item.filename).replace(/\.pdf$/i, "") || "Leták",
          validFrom,
          validTo,
          publication: leafletPublication(text(item.processing_status)),
          hasCover: item.has_cover === true,
          hasPdfFile: item.has_pdf_file === true,
          processingStatus: text(item.processing_status),
        }];
      })
    : [];
  if (leafletsResult.error) warnings.push("Letáky se nepodařilo načíst.");

  let imports: { id: string; createdAt: string; sourceType: string; note: string; batchNo: string | null; rawCount: number | null; quarantineCount: number | null }[] = [];
  try {
    const counted = await getRecentImportsWithCounts(12, guard.supabase);
    imports = counted.map((item) => ({
      id: item.id,
      createdAt: item.created_at,
      sourceType: item.source || "neuvedeno",
      note: text(item.meta?.note).slice(0, 180),
      batchNo: item.meta?.batch_no == null ? null : String(item.meta.batch_no),
      rawCount: item.insertedRaw,
      quarantineCount: item.insertedQuarantine,
    }));
  } catch {
    const importsResult = await guard.supabase
      .from("imports")
      .select("id, created_at, source_type, note, batch_no")
      .order("created_at", { ascending: false })
      .limit(12);
    imports = Array.isArray(importsResult.data)
      ? importsResult.data.flatMap((row) => {
          const item = asRecord(row);
          if (!item) return [];
          return [{
            id: text(item.id),
            createdAt: text(item.created_at),
            sourceType: text(item.source_type) || "neuvedeno",
            note: text(item.note).slice(0, 180),
            batchNo: item.batch_no == null ? null : String(item.batch_no),
            rawCount: null,
            quarantineCount: null,
          }];
        })
      : [];
    if (importsResult.error) warnings.push("Importy se nepodařilo načíst.");
  }

  const quarantineResult = await guard.supabase
    .from("offers_quarantine")
    .select("id, store_id, extracted_name, price_total, quarantine_reason, inserted_at")
    .order("inserted_at", { ascending: false })
    .limit(20);
  const quarantine = Array.isArray(quarantineResult.data)
    ? quarantineResult.data.flatMap((row) => {
        const item = asRecord(row);
        if (!item) return [];
        return [{
          id: text(item.id),
          storeId: text(item.store_id),
          name: text(item.extracted_name) || "Bez názvu",
          price: item.price_total == null ? null : Number(item.price_total),
          reason: text(item.quarantine_reason) || "bez důvodu",
          insertedAt: text(item.inserted_at),
        }];
      })
    : [];
  if (quarantineResult.error) warnings.push("Karanténa se nepodařila načíst.");

  let branchQuery = guard.supabase
    .from("store_branches")
    .select("id, retailer_id, branch_name, address_line, city, phone, is_active")
    .order("city", { ascending: true })
    .limit(120);
  if (q) branchQuery = branchQuery.or(`city.ilike.%${q.replace(/[%_,]/g, "")}%,branch_name.ilike.%${q.replace(/[%_,]/g, "")}%,retailer_id.ilike.%${q.replace(/[%_,]/g, "")}%`);
  const branchResult = await branchQuery;
  const branches = Array.isArray(branchResult.data)
    ? branchResult.data.flatMap((row) => {
        const item = asRecord(row);
        if (!item) return [];
        return [{
          id: Number(item.id),
          retailerId: text(item.retailer_id),
          branchName: text(item.branch_name),
          addressLine: text(item.address_line),
          city: text(item.city),
          phone: text(item.phone),
          isActive: item.is_active !== false,
        }];
      })
    : [];
  if (branchResult.error) warnings.push("Prodejny se nepodařilo načíst.");

  const adminsResult = await guard.supabase.from("admin_users").select("user_id, created_at").order("created_at", { ascending: false }).limit(30);
  const admins = Array.isArray(adminsResult.data)
    ? adminsResult.data.flatMap((row) => {
        const item = asRecord(row);
        if (!item) return [];
        const id = text(item.user_id);
        return [{ id, label: id ? `${id.slice(0, 8)}…` : "účet", createdAt: text(item.created_at) }];
      })
    : [];
  if (adminsResult.error) warnings.push("Seznam správců se nepodařilo načíst.");

  const beansResult = await guard.supabase
    .from("user_beans")
    .select("user_id, total_beans, current_streak")
    .order("total_beans", { ascending: false })
    .limit(8);
  const beansRows = Array.isArray(beansResult.data) ? beansResult.data : [];
  const beans = {
    available: !beansResult.error,
    top: beansRows.flatMap((row) => {
      const item = asRecord(row);
      if (!item) return [];
      const account = text(item.user_id);
      return [{ account: account ? `${account.slice(0, 8)}…` : "účet", totalBeans: Number(item.total_beans ?? 0), streak: Number(item.current_streak ?? 0) }];
    }),
  };
  if (beansResult.error) warnings.push("Zrnka se nepodařilo načíst.");

  const offersResult = await guard.supabase
    .from("offers_raw")
    .select("id, store_id, extracted_name, normalized_name, category, subcategory, price_total, price_standard, price_after_sale, price_with_loyalty_card, has_loyalty_card_price, unit_price_value, unit_price_unit")
    .order("id", { ascending: false })
    .limit(40);
  const anomalies = Array.isArray(offersResult.data)
    ? offersResult.data.flatMap((row) => {
        const item = asRecord(row);
        if (!item) return [];
        try {
          const decision = detectPriceAnomaly(item as unknown as OfferRow);
          if (!decision.flag) return [];
          return [{
            id: text(item.id),
            storeId: text(item.store_id),
            name: text(item.extracted_name) || "Bez názvu",
            price: item.price_total == null ? null : Number(item.price_total),
            severity: decision.severity,
            message: decision.ruleHits[0]?.message ?? decision.type,
          }];
        } catch {
          return [];
        }
      })
    : [];
  if (offersResult.error) warnings.push("Kontrola cen se nepodařila načíst.");

  const contentResult = await guard.supabase.rpc("admin_list_content_entries");
  const content = Array.isArray(contentResult.data)
    ? contentResult.data.flatMap((row) => {
        const item = asRecord(row);
        if (!item || typeof item.content_key !== "string") return [];
        const gap = seoGapLabel({
          contentKey: item.content_key,
          hasSeoTitle: item.has_seo_title === true,
          hasSeoDescription: item.has_seo_description === true,
          hasDraft: item.has_draft === true,
        });
        return gap ? [gap] : [];
      })
    : [];
  if (contentResult.error) warnings.push("SEO mezery se nepodařilo načíst.");

  const publishedLeaflets = leaflets.filter((item) => item.publication === "published").length;
  return NextResponse.json({
    today,
    warnings,
    counts: {
      leaflets: leaflets.length,
      publishedLeaflets,
      issues: leafletIssues(leaflets, today).length,
      imports: imports.length,
      quarantine: quarantine.length,
      branches: branches.length,
      inactiveBranches: branches.filter((item) => !item.isActive).length,
      admins: admins.length,
      anomalies: anomalies.length,
      seoGaps: content.length,
    },
    issues: leafletIssues(leaflets, today),
    imports,
    quarantine,
    branches,
    admins,
    beans,
    anomalies,
    content,
  });
}

type AdminGuard = Extract<Awaited<ReturnType<typeof requireAdminApi>>, { ok: true }>;

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/centrum", request);
  if (!guard.ok) return guard.response;
  const body = asRecord(await request.json().catch(() => null));
  if (body?.action === "update-branch") return updateBranch(guard, body);
  if (body?.action === "grant-admin") return grantAdmin(guard, body);
  if (body?.action === "revoke-admin") return revokeAdmin(guard, body);
  return NextResponse.json({ error: "Neznámá akce." }, { status: 400 });
}

async function updateBranch(guard: AdminGuard, body: Record<string, unknown>) {
  const parsed = parseBranchPatch(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const before = await guard.supabase
    .from("store_branches")
    .select("id, branch_name, address_line, city, phone, is_active")
    .eq("id", parsed.patch.id)
    .maybeSingle();
  const updated = await guard.supabase.from("store_branches").update({
    branch_name: parsed.patch.branchName,
    address_line: parsed.patch.addressLine,
    city: parsed.patch.city,
    phone: parsed.patch.phone || null,
    is_active: parsed.patch.isActive,
    updated_at: new Date().toISOString(),
  }).eq("id", parsed.patch.id);
  if (updated.error) return NextResponse.json({ error: "Prodejnu se nepodařilo uložit." }, { status: 502 });
  await recordAdminChange(guard.supabase, {
    actorEmail: guard.user.email ?? null,
    entityType: "branch",
    entityId: String(parsed.patch.id),
    action: "update-branch",
    beforeValue: asRecord(before.data),
    afterValue: { ...parsed.patch },
  });
  return NextResponse.json({ ok: true });
}

async function grantAdmin(guard: AdminGuard, body: Record<string, unknown>) {
  const parsed = parseAdminUserId(body.userId);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const inserted = await guard.supabase.from("admin_users").upsert({ user_id: parsed.userId }, { onConflict: "user_id" });
  if (inserted.error) return NextResponse.json({ error: "Správce se nepodařilo přidat." }, { status: 502 });
  await recordAdminChange(guard.supabase, {
    actorEmail: guard.user.email ?? null,
    entityType: "admin",
    entityId: parsed.userId,
    action: "grant-admin",
    beforeValue: null,
    afterValue: { userId: parsed.userId },
  });
  return NextResponse.json({ ok: true });
}

async function revokeAdmin(guard: AdminGuard, body: Record<string, unknown>) {
  const parsed = parseAdminUserId(body.userId);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.userId === guard.user.id) return NextResponse.json({ error: "Vlastní přístup si tady neodeberete." }, { status: 400 });
  const existing = await guard.supabase.from("admin_users").select("user_id", { count: "exact", head: true });
  if (existing.error || (existing.count ?? 0) <= 1) {
    return NextResponse.json({ error: "Posledního správce nelze odebrat." }, { status: 400 });
  }
  const removed = await guard.supabase.from("admin_users").delete().eq("user_id", parsed.userId);
  if (removed.error) return NextResponse.json({ error: "Správce se nepodařilo odebrat." }, { status: 502 });
  await recordAdminChange(guard.supabase, {
    actorEmail: guard.user.email ?? null,
    entityType: "admin",
    entityId: parsed.userId,
    action: "revoke-admin",
    beforeValue: { userId: parsed.userId },
    afterValue: null,
  });
  return NextResponse.json({ ok: true });
}
