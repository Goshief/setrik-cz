import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type QueueRow = {
  entity_id: string;
  risk: string | null;
  retailer_id: string | null;
  reason: string | null;
  created_at: string | null;
};

type ReviewContextRow = {
  offer_id: string;
  store_id: string;
  extracted_name: string | null;
  image_url: string | null;
  product_family_key: string | null;
  store_product_id: string | null;
  product_id: string | null;
  score: number | string | null;
  margin: number | string | null;
  decision_status: string | null;
  reasons: unknown;
  candidates: unknown;
};

type ProductRow = {
  id: string;
  name: string;
  brand: string | null;
  quantity_value: number | string | null;
  quantity_unit: string | null;
};

const PG_BIGINT_MAX = "9223372036854775807";

function normalizeOfferId(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) return null;
  const normalized = raw.replace(/^0+(?=\d)/, "");
  if (normalized === "0") return null;
  if (normalized.length > PG_BIGINT_MAX.length) return null;
  if (normalized.length === PG_BIGINT_MAX.length && normalized > PG_BIGINT_MAX) return null;
  return normalized;
}

function candidateIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return "";
      return String((item as Record<string, unknown>).product_id ?? "").trim();
    })
    .filter(Boolean);
}

function candidateScore(value: unknown, productId: string): number | null {
  if (!Array.isArray(value)) return null;
  const match = value.find((item) =>
    item && typeof item === "object" && String((item as Record<string, unknown>).product_id ?? "") === productId,
  ) as Record<string, unknown> | undefined;
  if (!match) return null;
  const parsed = Number(match.score);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/product-match-review", request);
  if (!guard.ok) return guard.response;

  const supabase = getSupabaseAdmin();
  const url = new URL(request.url);
  const productQ = (url.searchParams.get("q") ?? "").trim();

  if (productQ) {
    const { data, error } = await supabase
      .from("products")
      .select("id,name,brand,quantity_value,quantity_unit")
      .eq("is_active", true)
      .ilike("name", `%${productQ.replace(/[%_]/g, "")}%`)
      .order("name", { ascending: true })
      .limit(20);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, products: data ?? [] });
  }

  const { data: queueData, error: queueError } = await supabase
    .from("confidence_review_queue")
    .select("entity_id,risk,retailer_id,reason,created_at")
    .eq("feature", "product_matching")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(200);
  if (queueError) return NextResponse.json({ ok: false, error: queueError.message }, { status: 500 });

  const queue = (queueData ?? []) as QueueRow[];
  const offerIds = queue
    .map((row) => normalizeOfferId(row.entity_id))
    .filter((id): id is string => id !== null);
  if (!offerIds.length) return NextResponse.json({ ok: true, items: [], total: 0 });

  // The RPC casts PostgreSQL bigint IDs to text before JSON serialization, so
  // offer IDs remain lossless even after they grow past Number.MAX_SAFE_INTEGER.
  const { data: contextData, error: contextError } = await supabase.rpc("get_product_match_review_context", {
    p_offer_ids: offerIds,
  });
  if (contextError) return NextResponse.json({ ok: false, error: contextError.message }, { status: 500 });

  const contextRows = (contextData ?? []) as ReviewContextRow[];
  const productIds = Array.from(
    new Set(
      contextRows.flatMap((row) => [row.product_id ?? "", ...candidateIds(row.candidates)]).filter(Boolean),
    ),
  );
  let products: ProductRow[] = [];
  if (productIds.length) {
    const result = await supabase
      .from("products")
      .select("id,name,brand,quantity_value,quantity_unit")
      .in("id", productIds);
    if (result.error) return NextResponse.json({ ok: false, error: result.error.message }, { status: 500 });
    products = (result.data ?? []) as ProductRow[];
  }

  const contextById = new Map(contextRows.map((row) => [row.offer_id, row]));
  const productById = new Map(products.map((row) => [row.id, row]));

  const items = queue.flatMap((row) => {
    const offerId = normalizeOfferId(row.entity_id);
    if (!offerId) return [];
    const context = contextById.get(offerId);
    if (!context) return [];
    const ids = candidateIds(context.candidates);
    const candidates = ids.flatMap((id) => {
      const product = productById.get(id);
      if (!product) return [];
      return [{ ...product, score: candidateScore(context.candidates, id) }];
    });
    return [{
      offer: {
        id: offerId,
        store_id: context.store_id,
        extracted_name: context.extracted_name,
        image_url: context.image_url,
        product_family_key: context.product_family_key,
        store_product_id: context.store_product_id,
      },
      risk: row.risk,
      reason: row.reason,
      createdAt: row.created_at,
      decision: context.decision_status == null ? null : {
        offer_id: offerId,
        product_id: context.product_id,
        score: context.score,
        margin: context.margin,
        status: context.decision_status,
        reasons: context.reasons,
        candidates: context.candidates,
      },
      candidates,
    }];
  });

  return NextResponse.json({ ok: true, items, total: items.length });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/product-match-review", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const offerId = normalizeOfferId(body.offerId);
  const action = String(body.action ?? "").trim();
  const productId = body.productId == null ? null : String(body.productId).trim();
  const note = body.note == null ? null : String(body.note).trim();
  if (!offerId) {
    return NextResponse.json({ ok: false, error: "invalid_offer_id" }, { status: 400 });
  }
  if (!["approve_candidate", "select_product", "reject_match"].includes(action)) {
    return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 400 });
  }
  if (action !== "reject_match" && !productId) {
    return NextResponse.json({ ok: false, error: "missing_product_id" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("resolve_product_match_review", {
    p_offer_id: offerId,
    p_action: action,
    p_product_id: productId,
    p_note: note,
    p_reviewer: guard.user.email ?? guard.user.id,
  });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, result: data });
}
