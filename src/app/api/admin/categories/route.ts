import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { PUBLIC_RETAIL_CATEGORIES } from "@/domain/offers/publicRetailTaxonomy";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers });

const validId = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9_]{2,80}$/.test(s);
const validLabel = (s: unknown): s is string => typeof s === "string" && s.trim().length >= 2 && s.trim().length <= 120;
const optionalString = (x: unknown, max = 350) => typeof x === "string" && x.length <= max;

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/categories", request);
  if (!guard.ok) return guard.response;
  const db = getSupabaseAdmin();
  const { data, error } = await db.from("catalog_categories").select("*").order("sort_order", { ascending: true }).limit(500);
  if (error) return fail("Kategorie teď nelze načíst. Zkontrolujte databázovou migraci a zkuste to znovu.", 503);
  return NextResponse.json({ categories: data, defaults: PUBLIC_RETAIL_CATEGORIES.map(c => ({ id: c.id, label: c.label, subcategories: c.subcategories.map(s => ({id:s.id,label:s.label})) })) }, { headers });
}
export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/categories", request);
  if (!guard.ok) return guard.response;
  const body = await request.json().catch(() => null);
  if (!body || !validId(body.id) || !validLabel(body.label) ||
      !(body.parent_id == null || validId(body.parent_id))) return fail("Vyplňte platný identifikátor, název a nadřazenou kategorii.", 400);
  const db = getSupabaseAdmin();
  const entry = { id:body.id, label:body.label.trim(), parent_id:body.parent_id ?? null, sort_order:0, visible:false };
  const { error } = await db.from("catalog_categories").insert(entry);
  if (error) return fail("Kategorii se nepodařilo vytvořit. ID musí být jedinečné.", 409);
  await db.from("catalog_category_changes").insert({category_id:body.id,action:"create",after_data:entry,actor_id:guard.user.id});
  return NextResponse.json({ ok:true, category:entry }, { status:201, headers });
}
export async function PATCH(request: Request) {
  const guard = await requireAdminApi("/api/admin/categories", request);
  if (!guard.ok) return guard.response;
  const body = await request.json().catch(() => null);
  if (!body || !validId(body.id)) return fail("Neplatná kategorie.", 400);
  const db = getSupabaseAdmin();
  const { data:before, error:readError } = await db.from("catalog_categories").select("*").eq("id",body.id).single();
  if (readError || !before) return fail("Kategorie neexistuje.", 404);
  const changes: Record<string, unknown> = {};
  if ("label" in body) { if (!validLabel(body.label)) return fail("Název musí mít 2–120 znaků.",400); changes.label=body.label.trim(); }
  if ("description" in body) { if (!optionalString(body.description,2000)) return fail("Popis je příliš dlouhý.",400); changes.description=body.description; }
  if ("seo_title" in body) { if (!(body.seo_title === null || optionalString(body.seo_title,120))) return fail("Neplatný SEO titulek.",400); changes.seo_title=body.seo_title; }
  if ("seo_description" in body) { if (!(body.seo_description === null || optionalString(body.seo_description,350))) return fail("Neplatný SEO popis.",400); changes.seo_description=body.seo_description; }
  if ("visible" in body) { if (typeof body.visible !== "boolean") return fail("Neplatná viditelnost.",400); changes.visible=body.visible; }
  if ("sort_order" in body) { if (!Number.isInteger(body.sort_order) || Math.abs(body.sort_order)>100000) return fail("Neplatné pořadí.",400); changes.sort_order=body.sort_order; }
  if ("parent_id" in body) {
    if (!(body.parent_id===null || validId(body.parent_id)) || body.parent_id===body.id) return fail("Neplatná nadřazená kategorie.",400);
    // Moving to a descendant is blocked to preserve an acyclic tree.
    let cursor: string | null = body.parent_id;
    const seen = new Set<string>();
    while(cursor) {
      if(cursor===body.id || seen.has(cursor)) return fail("Kategorie nesmí být vlastní podkategorií.",409);
      seen.add(cursor);
      const { data:ancestor,error } = await db.from("catalog_categories").select("parent_id").eq("id",cursor).single();
      if(error || !ancestor) return fail("Nadřazená kategorie neexistuje.",404);
      cursor = ancestor.parent_id;
    }
    changes.parent_id=body.parent_id;
  }
  if (!Object.keys(changes).length) return fail("Nebyla zadána žádná změna.",400);
  changes.updated_at=new Date().toISOString();
  const {data:updated,error} = await db.from("catalog_categories").update(changes).eq("id",body.id).select("*").single();
  if(error) return fail("Změnu se nepodařilo uložit.",503);
  await db.from("catalog_category_changes").insert({category_id:body.id,action:"update",before_data:before,after_data:updated,actor_id:guard.user.id});
  return NextResponse.json({ok:true,category:updated},{headers});
}

/** Archive rather than delete: existing product associations must never disappear. */
export async function DELETE(request: Request) {
  const guard = await requireAdminApi("/api/admin/categories", request);
  if (!guard.ok) return guard.response;
  const body = await request.json().catch(() => null);
  if (!body || !validId(body.id)) return fail("Neplatná kategorie.", 400);
  const db = getSupabaseAdmin();
  const { data:before, error:readError } = await db.from("catalog_categories").select("*").eq("id", body.id).single();
  if (readError || !before) return fail("Kategorie neexistuje.", 404);
  const { data:children, error:childrenError } = await db.from("catalog_categories").select("id").eq("parent_id",body.id).eq("visible",true).limit(1);
  if (childrenError) return fail("Nelze ověřit podkategorie.", 503);
  if (children?.length) return fail("Nejprve skryjte nebo přesuňte viditelné podkategorie.", 409);
  const { data:updated,error } = await db.from("catalog_categories").update({visible:false,updated_at:new Date().toISOString()}).eq("id",body.id).select("*").single();
  if(error) return fail("Kategorii se nepodařilo skrýt.",503);
  const audit = await db.from("catalog_category_changes").insert({category_id:body.id,action:"archive",before_data:before,after_data:updated,actor_id:guard.user.id});
  if (audit.error) return fail("Kategorie byla skryta, ale zápis historie selhal. Kontaktujte správce.", 503);
  return NextResponse.json({ok:true,category:updated},{headers});
}
