import { cache } from "react";
import { loadAllDemoSeoOffers } from "@/lib/akceLeafletOnly";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { seoSegment } from "./publicSeoPaths";
import type { SeoPage } from "./publicSeoPageIndex";

export const loadSeoCatalog = cache(async () => {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
  const offers = await loadAllDemoSeoOffers(today);
  const db = getSupabaseAdmin();
  const ids = [...new Set(offers.map(o => String(o.id)).filter(id => /^[1-9][0-9]*$/.test(id)))];
  const mappings = new Map<string, { productId: string; storeId: string }>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from("offers_raw")
      .select("id,store_products(product_id,store_id,is_active)")
      .in("id", ids.slice(i, i + 100));
    if (error || !data) throw new Error("SEO offer identity lookup failed");
    for (const row of data) {
      const relation: unknown = row.store_products;
      const item = Array.isArray(relation) && relation.length === 1 ? relation[0] : relation;
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const link = item as Record<string, unknown>;
      if (link.is_active === true && typeof link.product_id === "string" && typeof link.store_id === "string") {
        mappings.set(String(row.id), { productId: link.product_id, storeId: link.store_id });
      }
    }
  }
  const rows = offers.flatMap(o => {
    const link = mappings.get(String(o.id));
    const productId = link && link.storeId === String(o.store_id) ? link.productId : null;
    const price = resolveOfferPrice(o, "display", today);
    if (!price.isPubliclyUsable || price.validityState !== "active" || price.effectivePrice == null || !Number.isFinite(price.effectivePrice) || price.effectivePrice <= 0) return [];
    return [{ id: String(o.id), productId, storeSlug: seoSegment(String(o.store_id)),
      name: String(o.extracted_name || o.normalized_name || ""), store: formatStoreDisplayName(o.store_id),
      price: price.effectivePrice, loyalty: price.requiresLoyaltyCard,
      pack: [o.pack_qty, o.pack_unit].filter(v => v != null).join(" "),
      validFrom: String(o.valid_from), validTo: String(o.valid_to) }];
  });
  return { total: offers.length, rows };
});

export async function loadSeoPageOffers(page: SeoPage) {
  const { rows } = await loadSeoCatalog();
  const ids = new Set(page.productIds);
  return rows.filter(row => row.productId !== null && ids.has(row.productId) && (!page.storeSlug || page.storeSlug === row.storeSlug));
}
