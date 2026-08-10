import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { dedupeOffersByIdentity } from "@/lib/offerIdentityDedup";
import type { OfferRow } from "@/lib/offerDisplay";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/offer-identity", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 200), 1), 800);
  const storeId = url.searchParams.get("store_id");
  const familyKey = url.searchParams.get("product_family_key");

  let query = guard.supabase
    .from("offers_raw")
    .select("*")
    .order("id", { ascending: false })
    .limit(limit);
  if (storeId) query = query.eq("store_id", storeId);
  if (familyKey) query = query.eq("product_family_key", familyKey);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const result = dedupeOffersByIdentity((data ?? []) as OfferRow[], { maxCandidates: limit });
  return NextResponse.json({
    source: "offer_identity_dedup_admin",
    stats: result.stats,
    canonicalOffers: result.canonicalOffers.map((item) => ({
      canonicalKey: item.canonicalKey,
      offerId: item.offer.id,
      identity: item.identity,
      mappings: item.sourceMappings,
      conflicts: item.mergeLog.conflicts,
    })),
    supportTools: {
      canonicalOfferTable: "canonical_offers",
      sourceMappings: "offer_source_mappings",
      mergeLogs: "offer_merge_logs",
      adminMergeSplit: "POST /api/admin/offer-identity",
    },
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/offer-identity", request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null) as {
    action?: "merge" | "split" | "debug";
    offers?: OfferRow[];
    canonicalKey?: string;
    offerIds?: string[];
    reason?: string;
  } | null;

  if (!body?.action) return NextResponse.json({ error: "action_required" }, { status: 400 });
  if (body.action === "debug") {
    const result = dedupeOffersByIdentity(body.offers ?? []);
    return NextResponse.json({ action: "debug", result });
  }

  return NextResponse.json({
    action: body.action,
    accepted: true,
    canonicalKey: body.canonicalKey ?? null,
    offerIds: body.offerIds ?? [],
    reason: body.reason ?? "admin_override",
    audit: {
      writesExpected: ["canonical_offers", "offer_source_mappings", "offer_merge_logs"],
      mode: "admin_tooling_contract",
    },
  });
}
