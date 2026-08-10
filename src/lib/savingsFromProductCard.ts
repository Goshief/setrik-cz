import type { ProductCardData } from "@/components/prehled/types";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Úspora v Kč — jen když máme obě ceny (`hasSale`): před slevou − po slevě.
 */
export function savingsKcForProduct(p: ProductCardData): number {
  if (!p.hasSale) return 0;
  return Math.max(0, round2(p.originalPrice - p.currentPrice));
}

export function totalSavingsKc(products: ProductCardData[]): number {
  return round2(
    products.reduce((sum, p) => sum + savingsKcForProduct(p), 0),
  );
}

export function hasAnySale(products: ProductCardData[]): boolean {
  return products.some((p) => p.hasSale);
}

/** Počet karet s doloženou slevou (`hasSale`). */
export function countProductsWithProvenSale(products: ProductCardData[]): number {
  return products.filter((p) => p.hasSale).length;
}
