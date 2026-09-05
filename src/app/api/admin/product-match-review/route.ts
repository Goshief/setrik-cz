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

type DecisionRow = {
  offer_id: string | number;
  product_id: string | null;
  score: number | string | null;
  margin: number | string | null;
  status: string;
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

  const [{ data: offers, error: offersError }, { data: decisions, error: decisionsError }] = await Promise.all([
    supabase
      .from("offers_raw")
      .select("id,store_id,extracted_name,image_url,product_family_key,store_product_id")
      .in("id", offerIds),
    supabase
      .from("product_match_decisions")
      .select("offer_id,product_id,score,margin,status,reasons,candidates")
      .in("offer_id", offerIds),
  ]);
  if (offersError) return NextResponse.json({ ok: false, error: offersError.message }, { status: 500 });
  if (decisionsError) return NextResponse.json({ ok: false, error: decisionsError.message }, { status: 500 });

  const decisionRows = (decisions ?? []) as DecisionRow[];
  const productIds = Array.from(
    new Set(
      decisionRows.flatMap((row) => [row.product_id ?? "", ...candidateIds(row.candidates)]).filter(Boolean),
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

  const offerById = new Map((offers ?? []).map((row) => [String(row.id), row]));
  const decisionById = new Map(decisionRows.map((row) => [String(row.offer_id), row]));
  const productById = new Map(products.map((row) => [row.id, row]));

  const items = queue.flatMap((row) => {
    const offerId = normalizeOfferId(row.entity_id);
    if (!offerId) return [];
    const offer = offerById.get(offerId);
    if (!offer) return [];
    const decision = decisionById.get(offerId);
    const ids = decision ? candidateIds(decision.candidates) : [];
    const candidates = ids.flatMap((id) => {
      const product = productById.get(id);
      if (!product) return [];
      return [{ ...product, score: candidateScore(decision?.candidates, id) }];
    });
    return [{
      offer: { ...offer, id: offerId },
      risk: row.risk,
      reason: row.reason,
      createdAt: row.created_at,
      decision: decision ?? null,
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
