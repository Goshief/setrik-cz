import { inferSeoCategory } from "./publicSeoInferCategory";
import { seoSegment } from "./publicSeoPaths";

export type SeoPreparationInput = {
  id: string;
  name: string;
  category?: string | null;
  quantity?: number | null;
  unit?: string | null;
  productKey?: string | null;
};

export function prepareSeoCandidate(row: SeoPreparationInput) {
  const name = row.name.split("·")[0].trim();
  const category = row.category?.trim() || inferSeoCategory(name);
  const quantity = typeof row.quantity === "number" && Number.isFinite(row.quantity) && row.quantity > 0 && row.unit?.trim()
    ? { value: row.quantity, unit: row.unit.trim() } : null;
  return {
    offerId: row.id,
    name,
    category,
    categorySlug: category ? seoSegment(category) : null,
    quantity,
    candidateKey: row.productKey?.trim() || null,
    // A normalization key is evidence, never automatic approval.
    approved: false as const,
    review: !name || !category || !quantity || !row.productKey ? "enrich" as const : "match" as const,
  };
}
