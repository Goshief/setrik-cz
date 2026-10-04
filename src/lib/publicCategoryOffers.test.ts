import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";

const loadPreparedPublicOffers = vi.fn();

vi.mock("@/lib/akceOffersPage", () => ({
  loadPreparedPublicOffers: (...args: unknown[]) => loadPreparedPublicOffers(...args),
}));

import { loadPublicCategoryOffers } from "./publicCategoryOffers";

function offer(partial: Partial<OfferRow> & Pick<OfferRow, "id" | "category">): OfferRow {
  return {
    store_id: "lidl",
    extracted_name: partial.category,
    price_total: 19,
    ...partial,
  } as OfferRow;
}

beforeEach(() => {
  loadPreparedPublicOffers.mockReset();
});

describe("loadPublicCategoryOffers", () => {
  it("keeps the category page up when the shared catalog read fails", async () => {
    loadPreparedPublicOffers.mockRejectedValue(
      new Error('{"code":"42501","message":"permission denied for view offers_visible"}'),
    );

    const result = await loadPublicCategoryOffers("napoje", "2026-10-04");

    expect(result.unavailable).toBe(true);
    expect(result.offers).toEqual([]);
    expect(result.dataAsOfYmd).toBe("2026-10-04");
  });

  it("returns only offers from the requested category", async () => {
    loadPreparedPublicOffers.mockResolvedValue({
      dataAsOfYmd: "2026-10-04",
      offers: [
        offer({ id: "1", category: "Nápoje", extracted_name: "Cola 1,5 l" }),
        offer({ id: "2", category: "Maso", extracted_name: "Kuřecí prsa" }),
      ],
    });

    const result = await loadPublicCategoryOffers("napoje", "2026-10-04");

    expect(result.unavailable).toBe(false);
    expect(result.offers.map((row) => row.id)).toEqual(["1"]);
  });

  it("can narrow a category to one subcategory", async () => {
    loadPreparedPublicOffers.mockResolvedValue({
      dataAsOfYmd: "2026-10-04",
      offers: [
        offer({ id: "1", category: "Nápoje", extracted_name: "Cola 1,5 l" }),
        offer({ id: "3", category: "Nápoje", extracted_name: "Čaj černý" }),
      ],
    });

    const result = await loadPublicCategoryOffers("napoje", "2026-10-04", "kava_caj");

    expect(result.unavailable).toBe(false);
    expect(result.offers.map((row) => row.id)).toEqual(["3"]);
  });
});
