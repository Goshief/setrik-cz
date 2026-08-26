import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  PUBLIC_RETAIL_CATEGORIES,
  publicRetailCategoryById,
  publicRetailCategoryForOffer,
  publicRetailSubcategoryById,
  publicRetailSubcategoryForOffer,
} from "./publicRetailTaxonomy";

function offer(name: string, category?: string): OfferRow {
  return {
    id: "1",
    extracted_name: name,
    normalized_name: name.toLocaleLowerCase("cs-CZ"),
    category: category ?? null,
  } as OfferRow;
}

describe("public retail taxonomy", () => {
  it("exposes exactly 16 stable top-level categories with unique ids", () => {
    expect(PUBLIC_RETAIL_CATEGORIES).toHaveLength(16);
    expect(new Set(PUBLIC_RETAIL_CATEGORIES.map((item) => item.id)).size).toBe(16);
    expect(PUBLIC_RETAIL_CATEGORIES.every((item) => item.subcategories.length >= 2)).toBe(true);
  });

  it("keeps pharmacy as a top-level category", () => {
    expect(publicRetailCategoryById("lekarna")?.label).toBe("Lékárna");
    expect(publicRetailCategoryForOffer(offer("Ibalgin 400 mg"))?.id).toBe("lekarna");
  });

  it("classifies alcohol under drinks and preserves the old route alias", () => {
    expect(publicRetailCategoryForOffer(offer("Víno bílé 0,75 l"))?.id).toBe("napoje");
    expect(publicRetailCategoryById("alkohol")?.id).toBe("napoje");
    expect(publicRetailSubcategoryForOffer(offer("Víno bílé 0,75 l"), "napoje")?.id).toBe("alkohol");
  });

  it("resolves a category-scoped subcategory", () => {
    expect(publicRetailSubcategoryById("mlecne_chlazene", "syry")?.label).toBe("Sýry");
    expect(publicRetailSubcategoryForOffer(offer("Mozzarella 125 g"), "mlecne_chlazene")?.id).toBe("syry");
    expect(publicRetailSubcategoryById("drogerie", "syry")).toBeNull();
  });
});
