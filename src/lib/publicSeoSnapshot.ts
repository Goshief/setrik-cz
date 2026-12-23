import { cache } from "react";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { buildPublicSeoPageIndex, type ApprovedSeoProduct } from "./publicSeoPageIndex";
import type { PublicSeoIdentity } from "./publicSeoPaths";

function identity(value: unknown): PublicSeoIdentity {
  if (!value || typeof value !== "object") throw new Error("Invalid SEO identity");
  const v = value as Record<string, unknown>;
  if (typeof v.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug) ||
      typeof v.name !== "string" || !v.name.trim()) throw new Error("Invalid SEO identity");
  return { slug: v.slug, name: v.name };
}

export const loadPublicSeoSnapshot = cache(async () => {
  if (process.env.SETRIK_PUBLIC_SEO_SNAPSHOT !== "true") return [];
  const { data, error } = await getSupabaseAdmin().from("public_seo_snapshot")
    .select("product,family,category,stores").eq("approved", true).order("id").limit(1001);
  if (error || !data || data.length > 1000) throw new Error("SEO snapshot unavailable or exceeds configured limit");
  const products: ApprovedSeoProduct[] = data.map(row => {
    if (!Array.isArray(row.stores)) throw new Error("Invalid SEO stores");
    return { product: identity(row.product), family: identity(row.family), category: identity(row.category), stores: row.stores.map(identity) };
  });
  return buildPublicSeoPageIndex(products);
});
