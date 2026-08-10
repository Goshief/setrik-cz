export type ReviewStatus = "ok" | "review";

export type ReviewReason =
  | "missing_packaging"
  | "missing_brand"
  | null;

/**
 * Označení kvality – stejná logika jako při importu.
 * Pořadí: balení → značka → ok.
 */
export function computeReviewFields(product: {
  pack_qty?: unknown;
  pack_unit?: unknown;
  pack_unit_qty?: unknown;
  brand?: unknown;
}): {
  review_status: ReviewStatus;
  review_reason: ReviewReason;
} {
  const pq = product.pack_qty;
  const pu = product.pack_unit;
  const pqu = product.pack_unit_qty;

  const packagingMissing =
    pq === null ||
    pq === undefined ||
    pu === null ||
    pu === undefined ||
    pqu === null ||
    pqu === undefined;

  if (packagingMissing) {
    return {
      review_status: "review",
      review_reason: "missing_packaging",
    };
  }

  if (product.brand === null || product.brand === undefined) {
    return {
      review_status: "review",
      review_reason: "missing_brand",
    };
  }

  return {
    review_status: "ok",
    review_reason: null,
  };
}
