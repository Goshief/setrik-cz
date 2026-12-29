import { guardUserFacingOffer } from "@/domain/offers/guards";
import { isOfferHiddenFromPublicSearch } from "@/lib/offerInternalTestFilter";
import { parseOfferDateYmd, type OfferRow } from "@/lib/offerDisplay";
import { formatOfferPackaging } from "@/lib/offerPackaging";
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
    if (!price.isPubliclyUsable || (price.validityState !== "active" && price.validityState !== "future") || price.effectivePrice == null || !Number.isFinite(price.effectivePrice) || price.effectivePrice <= 0) return [];
    return [{ id: String(o.id), productId, storeSlug: seoSegment(String(o.store_id)),
      name: String(o.extracted_name || o.normalized_name || ""), store: formatStoreDisplayName(o.store_id),
      price: price.effectivePrice, loyalty: price.requiresLoyaltyCard,
      pack: [o.pack_qty, o.pack_unit].filter(v => v != null).join(" "),
      validFrom: String(o.valid_from), validTo: String(o.valid_to),
      state: price.validityState }];
  });
  return { total: offers.length, rows };
});

export async function loadSeoPageOffers(page: SeoPage) {
  const { rows } = await loadSeoCatalog();
  const ids = new Set(page.productIds);
  return rows.filter(row => row.productId !== null && ids.has(row.productId) && (!page.storeSlug || page.storeSlug === row.storeSlug));
}


/** SEO product pages use a bounded history query, not the complete offer feed. */

export function projectVerifiedSeoOffer(row: OfferRow, today: string) {
  const validFrom = parseOfferDateYmd(row.valid_from);
  const validTo = parseOfferDateYmd(row.valid_to);
  if (!validFrom || !validTo || validFrom > validTo || row.source_type !== "leaflet" ||
    isOfferHiddenFromPublicSearch(row as unknown as Record<string, unknown>)) return null;
  const expired = validTo < today;
  // A historical price is evaluated at the end of its actual validity, never as today's price.
  const referenceDay = expired ? validTo : today;
  if (!guardUserFacingOffer(row, referenceDay, "legacy", true).ok) return null;
  const price = resolveOfferPrice(row, "display", referenceDay);
  if (!price.isPubliclyUsable || price.effectivePrice == null || price.effectivePrice <= 0 ||
    !Number.isFinite(price.effectivePrice)) return null;
  return { id: String(row.id), name: String(row.extracted_name || row.normalized_name || ""),
    store: formatStoreDisplayName(row.store_id), pack: formatOfferPackaging(row),
    price: price.effectivePrice, loyalty: price.requiresLoyaltyCard, validFrom, validTo,
    state: expired ? "expired" as const : validFrom > today ? "future" as const : "active" as const };
}

export const loadStableSeoOffersForProducts = cache(async (productIds: readonly string[]) => {
  if (!productIds.length) return [];
  const db = getSupabaseAdmin();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
  const { data: links, error: linkError } = await db.from("store_products").select("id,store_id")
    .in("product_id", [...productIds]).eq("is_active", true).limit(100);
  if (linkError || !links) throw new Error("SEO product stores unavailable");
  if (!links.length) return [];
  const storeByLink = new Map(links.map(l => [String(l.id), String(l.store_id)]));
  const select = "id,store_id,store_product_id,extracted_name,normalized_name,pack_qty,pack_unit,pack_unit_qty,price_total,price_corrected_total,price_standard,price_after_sale,price_with_loyalty_card,has_loyalty_card_price,price_public_blocked,price_anomaly_flag,price_anomaly_severity,valid_from,valid_to,source_type,review_status,review_reason,notes";
  const { data: raw, error: rawError } = await db.from("offers_raw").select(select)
    .in("store_product_id", [...storeByLink.keys()]).eq("source_type", "leaflet")
    .order("valid_to", { ascending: false }).order("id", { ascending: false }).limit(100);
  if (rawError || !raw) throw new Error("SEO product offers unavailable");
  if (!raw.length) return [];
  // Only previously approved positions of the original leaflet can appear here.
  const { data: approved, error: approvalError } = await db.from("leaflet_item_candidates")
    .select("approved_offer_id").in("approved_offer_id", raw.map(o => o.id)).eq("status", "approved").limit(500);
  if (approvalError || !approved) throw new Error("SEO leaflet verification unavailable");
  const approvedIds = new Set(approved.map(c => String(c.approved_offer_id)));
  return raw.flatMap(o => {
    if (!approvedIds.has(String(o.id)) || storeByLink.get(String(o.store_product_id)) !== String(o.store_id)) return [];
    const projected = projectVerifiedSeoOffer(o as unknown as OfferRow, today);
    return projected ? [projected] : [];
  });
});

export const loadStableSeoProductOffers = cache((productId: string) => loadStableSeoOffersForProducts([productId]));
