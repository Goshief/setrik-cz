import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { prepareSeoCandidate } from "./publicSeoPreparation";

/** Server-side, read-only preparation. Includes expired offers. */
export async function loadSeoIdentityInventory() {
  const db = getSupabaseAdmin();
  const candidates: ReturnType<typeof prepareSeoCandidate>[] = [];
  let cursor = 0;
  for (;;) {
    const { data, error } = await db.from("offer_normalization_profiles")
      .select("offers_raw_id,product_key,quantity_value,quantity_unit,offers_raw(extracted_name,category_canonical)")
      .gt("offers_raw_id", cursor).order("offers_raw_id").limit(250);
    if (error || !data) throw new Error("SEO identity inventory unavailable");
    if (!data.length) break;
    for (const row of data) {
      const relation: unknown = row.offers_raw;
      const offer = Array.isArray(relation) && relation.length === 1 ? relation[0] : relation;
      if (!offer || typeof offer !== "object" || Array.isArray(offer)) throw new Error("Missing inventory offer");
      const source = offer as Record<string, unknown>;
      candidates.push(prepareSeoCandidate({
        id: String(row.offers_raw_id),
        name: typeof source.extracted_name === "string" ? source.extracted_name : "",
        category: typeof source.category_canonical === "string" ? source.category_canonical : null,
        quantity: row.quantity_value == null ? null : Number(row.quantity_value),
        unit: row.quantity_unit,
        productKey: row.product_key,
      }));
    }
    const next = Number(data[data.length - 1].offers_raw_id);
    if (!Number.isSafeInteger(next) || next <= cursor) throw new Error("Invalid inventory cursor");
    cursor = next;
  }
  return candidates;
}
