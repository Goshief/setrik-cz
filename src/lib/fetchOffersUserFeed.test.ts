import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfferRow } from "./offerDisplay";

const {
  fetchOffersForHomeMock,
  applyOfferEditorialMock,
  applyOfferAdminOverridesMock,
  applyOfferImageOverridesMock,
} = vi.hoisted(() => ({
  fetchOffersForHomeMock: vi.fn(),
  applyOfferEditorialMock: vi.fn(async (offers: OfferRow[]) => offers),
  applyOfferAdminOverridesMock: vi.fn(async (offers: OfferRow[]) => offers),
  applyOfferImageOverridesMock: vi.fn(async (offers: OfferRow[]) => offers),
}));

vi.mock("./fetchOffersVisible", () => ({
  fetchOffersForHome: fetchOffersForHomeMock,
}));

vi.mock("./offerEditorial", () => ({ applyOfferEditorial: applyOfferEditorialMock }));
vi.mock("./offerAdminOverrides", () => ({ applyOfferAdminOverrides: applyOfferAdminOverridesMock }));
vi.mock("./offerImageOverrides", () => ({ applyOfferImageOverrides: applyOfferImageOverridesMock }));

import { fetchOffersForUserFeed } from "./fetchOffersUserFeed";

function row(patch: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "1",
    store_id: "lidl",
    extracted_name: "Máslo",
    normalized_name: "maslo",
    price_total: 39.9,
    brand: null,
    category: null,
    valid_from: "2000-01-01",
    valid_to: "2000-01-31",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: "published",
    review_reason: null,
    ...patch,
  };
}

describe("fetchOffersForUserFeed", () => {
  beforeEach(() => {
    fetchOffersForHomeMock.mockReset();
    applyOfferEditorialMock.mockClear();
    applyOfferAdminOverridesMock.mockClear();
    applyOfferImageOverridesMock.mockClear();
    applyOfferEditorialMock.mockImplementation(async (offers: OfferRow[]) => offers);
    applyOfferAdminOverridesMock.mockImplementation(async (offers: OfferRow[]) => offers);
    applyOfferImageOverridesMock.mockImplementation(async (offers: OfferRow[]) => offers);
  });

  it("does not reintroduce rows when the public pipeline filters everything", async () => {
    const input = [row()];
    fetchOffersForHomeMock.mockResolvedValue(input);

    const result = await fetchOffersForUserFeed();

    expect(result.offers).toEqual([]);
    expect(result.metrics.blockedByReason.expired).toBe(1);
    expect(result.metrics.outputCount).toBe(0);
    expect(input).toHaveLength(1);
  });

  it("aplikuje publikovaný admin override na veřejný feed", async () => {
    fetchOffersForHomeMock.mockResolvedValue([
      row({ valid_from: "2026-01-01", valid_to: "2099-12-31" }),
    ]);
    applyOfferAdminOverridesMock.mockImplementation(async (offers: OfferRow[]) =>
      offers.map((offer) => ({
        ...offer,
        extracted_name: "Název z administrace",
        price_total: 29.9,
      })),
    );

    const result = await fetchOffersForUserFeed();

    expect(result.offers[0]?.extracted_name).toBe("Název z administrace");
    expect(result.offers[0]?.price_total).toBe(29.9);
    expect(applyOfferAdminOverridesMock).toHaveBeenCalledOnce();
  });
});
