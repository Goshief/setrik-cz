import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  calculateCrossStoreDelta,
  normalizeOfferPrice,
  normalizedPlannerPortionCost,
  validateWatchlistDrop,
  type NormalizedBaseUnit,
  type PriceMode,
} from "@/lib/crossStorePriceNormalization";

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asOffer(value: unknown): OfferRow | null {
  const body = asObject(value);
  if (!body.id) return null;
  return body as OfferRow;
}

function priceMode(value: unknown): PriceMode {
  return value === "card" || value === "both" ? value : "default";
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/price-normalization", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100), 1), 300);
  const storeId = url.searchParams.get("store_id");

  let query = guard.supabase
    .from("price_normalization_audit")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (storeId) query = query.eq("store_id", storeId);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    source: "cross_store_price_normalization_admin",
    total: data?.length ?? 0,
    audits: data ?? [],
    dashboard: {
      packCorrectionTools: "normalized pack_size/unit_type correction payloads",
      comparabilityDebug: "delta action returns reasons, invariant and audit trail",
      anomalyPolicy: "blocked comparisons must not emit cheaper/ranking/watchlist/export claims",
    },
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/price-normalization", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const action = String(body.action ?? "");

  if (action === "normalize") {
    const offer = asOffer(body.offer);
    if (!offer) return NextResponse.json({ error: "invalid_offer" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      normalized: normalizeOfferPrice(offer, { priceMode: priceMode(body.priceMode) }),
    });
  }

  if (action === "delta") {
    const anchor = asOffer(body.anchor);
    const candidate = asOffer(body.candidate);
    if (!anchor || !candidate) return NextResponse.json({ error: "invalid_delta_offers" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      delta: calculateCrossStoreDelta(anchor, candidate, {
        priceMode: priceMode(body.priceMode),
        claimCheaper: body.claimCheaper !== false,
      }),
    });
  }

  if (action === "planner-portion") {
    const offer = asOffer(body.offer);
    const requested = asObject(body.requested);
    if (!offer) return NextResponse.json({ error: "invalid_offer" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      planner: normalizedPlannerPortionCost(offer, {
        unit: String(requested.unit ?? "g") as NormalizedBaseUnit,
        qty: Number(requested.qty ?? 0),
      }, { priceMode: priceMode(body.priceMode) }),
    });
  }

  if (action === "watchlist-drop") {
    const current = asOffer(body.current);
    const prior = asOffer(body.prior);
    if (!current || !prior) return NextResponse.json({ error: "invalid_watchlist_offers" }, { status: 400 });
    return NextResponse.json({
      ok: true,
      watchlist: validateWatchlistDrop({
        current,
        prior,
        priceMode: priceMode(body.priceMode),
        minDropPercent: Number(body.minDropPercent ?? 0.03),
      }),
    });
  }

  if (action === "pack-correction") {
    return NextResponse.json({
      ok: true,
      correction: {
        offerId: body.offerId ?? null,
        correctedBy: guard.user.email ?? guard.user.id,
        unitType: body.unitType ?? null,
        packSize: body.packSize ?? null,
        multipackMeta: asObject(body.multipackMeta),
        replayStatus: "pending",
      },
      truthLayerWrite: "admin_correction_payload_only_requires_explicit_persistence",
    });
  }

  return NextResponse.json({ error: "invalid_price_normalization_action" }, { status: 400 });
}
