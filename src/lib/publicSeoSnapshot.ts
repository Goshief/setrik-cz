import { cache } from "react";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { buildPublicSeoPageIndex, type ApprovedSeoProduct } from "./publicSeoPageIndex";
import { publicProductPath, type PublicSeoIdentity } from "./publicSeoPaths";

function identity(value: unknown): PublicSeoIdentity {
  if (!value || typeof value !== "object") throw new Error("Invalid SEO identity");
  const v = value as Record<string, unknown>;
  if (typeof v.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug) ||
      typeof v.name !== "string" || !v.name.trim()) throw new Error("Invalid SEO identity");
  return { slug: v.slug, name: v.name };
}

export const loadPublicSeoSnapshot = cache(async () => {
  if (process.env.SETRIK_PUBLIC_SEO_SNAPSHOT !== "true") return [];
  const products: ApprovedSeoProduct[] = [];
  const db = getSupabaseAdmin();
  let cursor: string | undefined;
  for (;;) {
    let query = db.from("public_seo_snapshot").select("id,product,family,category,stores")
      .eq("approved", true).order("id").limit(500);
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query;
    if (error || !data) throw new Error("SEO snapshot unavailable");
    for (const row of data) {
      if (!Array.isArray(row.stores)) throw new Error("Invalid SEO stores");
      if (typeof row.id !== "string") throw new Error("Invalid SEO product ID");
      products.push({ productId: row.id, product: identity(row.product), family: identity(row.family), category: identity(row.category), stores: row.stores.map(identity) });
    }
    if (data.length === 0) break;
    const next = data[data.length - 1].id;
    if (typeof next !== "string" || next === cursor) throw new Error("Invalid SEO pagination cursor");
    cursor = next;
  }
  return buildPublicSeoPageIndex(products);
});

/** Stable destination for an approved canonical product; no private data is returned. */
export async function resolveApprovedPublicProductPathForOffer(id: string): Promise<string | null> {
  if (process.env.SETRIK_PUBLIC_SEO_SNAPSHOT !== "true" || !/^[1-9][0-9]*$/.test(id)) return null;
  const db = getSupabaseAdmin();
  const { data: row, error } = await db.from("offers_raw").select("store_id,store_products(product_id,store_id,is_active)").eq("id", id).maybeSingle();
  if (error) throw new Error("SEO offer link unavailable");
  if (!row) return null;
  const relation: unknown = row.store_products;
  const item = Array.isArray(relation) && relation.length === 1 ? relation[0] : relation;
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const link = item as Record<string, unknown>;
  if (link.is_active !== true || link.store_id !== row.store_id || typeof link.product_id !== "string") return null;
  const { data: approved, error: snapshotError } = await db.from("public_seo_snapshot").select("product").eq("id", link.product_id).eq("approved", true).maybeSingle();
  if (snapshotError) throw new Error("SEO product link unavailable");
  return approved ? publicProductPath(identity(approved.product)) : null;
}
