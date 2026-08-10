import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
function cleanImageUrl(value: string | null | undefined): string | null {
  const t = String(value ?? "").trim();
  if (!t) return null;
  if (/placehold\.co\//i.test(t)) return null;
  if (!/^https?:\/\//i.test(t)) return null;
  return t;
}

function parseScope(raw: unknown): "offer" | "entity" | "product_type" | null {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "offer" || s === "entity" || s === "product_type") return s;
  return null;
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/images/override", request);
  if (!guard.ok) return guard.response;
  const admin = getSupabaseAdmin();

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const scope = parseScope(body.scope);
  if (!scope) {
    return NextResponse.json({ error: "Invalid scope" }, { status: 400 });
  }

  const hideImage = Boolean(body.hideImage);
  const imageAlt =
    typeof body.imageAlt === "string" ? body.imageAlt.trim() || null : null;
  const source =
    typeof body.source === "string" && body.source.trim()
      ? body.source.trim().slice(0, 120)
      : "admin_images_ui";

  const cleanedUrl = hideImage ? null : cleanImageUrl(typeof body.imageUrl === "string" ? body.imageUrl : null);
  if (!hideImage && !cleanedUrl) {
    return NextResponse.json(
      { error: "imageUrl must be a valid http(s) URL unless hideImage is true" },
      { status: 400 },
    );
  }

  const uid = guard.user.id;

  try {
    if (scope === "offer") {
      const oidRaw = body.offerId != null ? String(body.offerId).trim() : "";
      const oid = Number(oidRaw);
      if (!oidRaw || !Number.isFinite(oid) || !Number.isSafeInteger(oid)) {
        return NextResponse.json({ error: "offerId required for scope offer" }, { status: 400 });
      }

      const { error: delErr } = await admin
        .from("offer_image_overrides")
        .delete()
        .eq("scope", "offer")
        .eq("offer_id", oid);
      if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

      const { error: insErr } = await admin.from("offer_image_overrides").insert({
        scope: "offer",
        offer_id: oid,
        entity_key: null,
        product_type: null,
        image_url: cleanedUrl,
        image_alt: imageAlt,
        source,
        hide_image: hideImage,
        created_by: uid,
        updated_by: uid,
      });
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    }

    if (scope === "entity") {
      const entityKey =
        typeof body.entityKey === "string" ? body.entityKey.trim() : "";
      if (!entityKey) {
        return NextResponse.json({ error: "entityKey required for scope entity" }, { status: 400 });
      }

      const { error: delErr } = await admin
        .from("offer_image_overrides")
        .delete()
        .eq("scope", "entity")
        .eq("entity_key", entityKey);
      if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

      const { error: insErr } = await admin.from("offer_image_overrides").insert({
        scope: "entity",
        offer_id: null,
        entity_key: entityKey,
        product_type: null,
        image_url: cleanedUrl,
        image_alt: imageAlt,
        source,
        hide_image: hideImage,
        created_by: uid,
        updated_by: uid,
      });
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const productType =
      typeof body.productTypeKey === "string"
        ? body.productTypeKey.trim().toLowerCase()
        : "";
    if (!productType) {
      return NextResponse.json(
        { error: "productTypeKey required for scope product_type" },
        { status: 400 },
      );
    }

    const { error: delErr } = await admin
      .from("offer_image_overrides")
      .delete()
      .eq("scope", "product_type")
      .eq("product_type", productType);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

    const { error: insErr } = await admin.from("offer_image_overrides").insert({
      scope: "product_type",
      offer_id: null,
      entity_key: null,
      product_type: productType,
      image_url: cleanedUrl,
      image_alt: imageAlt,
      source,
      hide_image: hideImage,
      created_by: uid,
      updated_by: uid,
    });
    if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const guard = await requireAdminApi("/api/admin/images/override", request);
  if (!guard.ok) return guard.response;
  const admin = getSupabaseAdmin();

  const url = new URL(request.url);
  const scope = parseScope(url.searchParams.get("scope"));

  try {
    if (scope === "offer") {
      const oidRaw = url.searchParams.get("offerId")?.trim() ?? "";
      const oid = Number(oidRaw);
      if (!oidRaw || !Number.isFinite(oid) || !Number.isSafeInteger(oid)) {
        return NextResponse.json({ error: "offerId required" }, { status: 400 });
      }
      const { error } = await admin
        .from("offer_image_overrides")
        .delete()
        .eq("scope", "offer")
        .eq("offer_id", oid);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    }

    if (scope === "entity") {
      const entityKey = url.searchParams.get("entityKey")?.trim() ?? "";
      if (!entityKey) {
        return NextResponse.json({ error: "entityKey required" }, { status: 400 });
      }
      const { error } = await admin
        .from("offer_image_overrides")
        .delete()
        .eq("scope", "entity")
        .eq("entity_key", entityKey);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    }

    if (scope === "product_type") {
      const productType = url.searchParams.get("productTypeKey")?.trim().toLowerCase() ?? "";
      if (!productType) {
        return NextResponse.json({ error: "productTypeKey required" }, { status: 400 });
      }
      const { error } = await admin
        .from("offer_image_overrides")
        .delete()
        .eq("scope", "product_type")
        .eq("product_type", productType);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    }

    return NextResponse.json({ error: "Invalid scope" }, { status: 400 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
