import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  OFFER_DETAIL_SELECT,
  loadOfferDetailById,
} from "@/lib/loadOfferDetail";

const db = vi.hoisted(() => ({
  result: { data: null, error: null } as {
    data: Record<string, unknown> | null;
    error: Record<string, unknown> | null;
  },
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("@/lib/supabase/public", () => ({
  createPublicSupabaseClient: () => ({
    from: db.from,
  }),
}));

function row(overrides: Partial<OfferRow> = {}): Record<string, unknown> {
  return {
    id: "330",
    store_id: "albert",
    extracted_name: "Máslo 250 g",
    normalized_name: "maslo 250 g",
    price_total: 46.9,
    price_standard: 61.9,
    price_after_sale: 46.9,
    price_with_loyalty_card: null,
    has_loyalty_card_price: false,
    promo_type: "sale_price",
    brand: "Albert",
    brand_type: "private_label",
    category: "Mléčné výrobky",
    pack_qty: 0.25,
    pack_unit_qty: 0.25,
    pack_unit: "kg",
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    unit_price_value: 187.6,
    unit_price_unit: "CZK/kg",
    review_status: "published",
    review_reason: null,
    ...overrides,
  };
}

describe("loadOfferDetailById", () => {
  beforeEach(() => {
    db.result = { data: null, error: null };
    db.from.mockReset();
    db.select.mockReset();
    db.eq.mockReset();
    db.maybeSingle.mockReset();
    db.from.mockImplementation(() => ({ select: db.select }));
    db.select.mockImplementation(() => ({ eq: db.eq }));
    db.eq.mockImplementation(() => ({ maybeSingle: db.maybeSingle }));
    db.maybeSingle.mockImplementation(async () => db.result);
  });

  it("načte jediný řádek z offers_visible podle přesného ID", async () => {
    db.result = { data: row(), error: null };

    const result = await loadOfferDetailById("330", "2026-07-27");

    expect(result.kind).toBe("found");
    if (result.kind !== "found") throw new Error("expected found");
    expect(result.viewModel.identity.offerId).toBe("330");
    expect(result.viewModel.identity.canonicalPath).toBe(
      "/nabidky/maslo-250-g-albert-330",
    );
    expect(db.from).toHaveBeenCalledWith("offers_visible");
    expect(db.select).toHaveBeenCalledWith(OFFER_DETAIL_SELECT);
    expect(db.eq).toHaveBeenCalledWith("id", "330");
    expect(db.maybeSingle).toHaveBeenCalledTimes(1);
  });

  it("rozliší nenalezený řádek od DB chyby", async () => {
    await expect(
      loadOfferDetailById("999999", "2026-07-27"),
    ).resolves.toEqual({ kind: "not_found", offerId: "999999" });

    db.result = {
      data: null,
      error: {
        code: "42501",
        message: "permission denied",
        details: "read blocked",
        hint: "check policy",
      },
    };
    await expect(loadOfferDetailById("330", "2026-07-27")).resolves.toEqual({
      kind: "error",
      offerId: "330",
      error: {
        code: "42501",
        message: "permission denied",
        details: "read blocked",
        hint: "check policy",
      },
    });
  });

  it("neplatné ID odmítne bez databázového dotazu", async () => {
    await expect(loadOfferDetailById("x", "2026-07-27")).resolves.toEqual({
      kind: "not_found",
      offerId: "x",
    });
    expect(db.from).not.toHaveBeenCalled();
  });

  it("rozliší expirovanou a neveřejnou nabídku", async () => {
    db.result = {
      data: row({ valid_to: "2026-07-26" }),
      error: null,
    };
    const expired = await loadOfferDetailById("330", "2026-07-27");
    expect(expired.kind).toBe("expired");
    if (expired.kind !== "expired") throw new Error("expected expired");
    expect(expired.viewModel.validity.status).toBe("expired");

    db.result = {
      data: row({ review_status: "review" }),
      error: null,
    };
    vi.stubEnv("NEXT_PUBLIC_OFFERS_PIPELINE_MODE", "strict");
    await expect(loadOfferDetailById("330", "2026-07-27")).resolves.toEqual({
      kind: "unavailable",
      offerId: "330",
      reason: "pipeline_not_published",
    });
    vi.unstubAllEnvs();
  });

  it("nezveřejní interní ani cenově blokovaný řádek", async () => {
    db.result = {
      data: row({ extracted_name: "E2E test produkt" }),
      error: null,
    };
    await expect(loadOfferDetailById("330", "2026-07-27")).resolves.toEqual({
      kind: "unavailable",
      offerId: "330",
      reason: "internal",
    });

    db.result = {
      data: row({
        id: "1",
        extracted_name: "Nutella",
        store_id: "Test Store",
      }),
      error: null,
    };
    await expect(loadOfferDetailById("1", "2026-07-27")).resolves.toEqual({
      kind: "unavailable",
      offerId: "1",
      reason: "internal",
    });

    db.result = {
      data: row({ price_public_blocked: true }),
      error: null,
    };
    await expect(loadOfferDetailById("330", "2026-07-27")).resolves.toEqual({
      kind: "unavailable",
      offerId: "330",
      reason: "unsafe_price",
    });
  });

  it("nezamění nabídky 107 a 307 se stejným názvem", async () => {
    db.result = {
      data: row({
        id: "107",
        extracted_name: "Banány 1 kg",
        normalized_name: "banany 1 kg",
        store_id: "kaufland",
        pack_qty: 1,
        pack_unit_qty: 1,
        pack_unit: "kg",
      }),
      error: null,
    };
    const first = await loadOfferDetailById("107", "2026-07-27");

    db.result = {
      data: row({
        id: "307",
        extracted_name: "Banány 1 kg",
        normalized_name: "banany 1 kg",
        store_id: "albert",
        pack_qty: 1,
        pack_unit_qty: 1,
        pack_unit: "kg",
      }),
      error: null,
    };
    const second = await loadOfferDetailById("307", "2026-07-27");

    expect(first.kind).toBe("found");
    expect(second.kind).toBe("found");
    if (first.kind !== "found" || second.kind !== "found") {
      throw new Error("expected both offers");
    }
    expect(first.viewModel.identity).toMatchObject({
      offerId: "107",
      storeId: "kaufland",
      canonicalPath: "/nabidky/banany-1-kg-kaufland-107",
    });
    expect(second.viewModel.identity).toMatchObject({
      offerId: "307",
      storeId: "albert",
      canonicalPath: "/nabidky/banany-1-kg-albert-307",
    });
    expect(db.eq).toHaveBeenNthCalledWith(1, "id", "107");
    expect(db.eq).toHaveBeenNthCalledWith(2, "id", "307");
  });

  it("serves a bundled recovery offer when the database row is missing", async () => {
    const result = await loadOfferDetailById("900001", "2026-09-16");
    expect(result.kind).toBe("found");
    if (result.kind !== "found") throw new Error("expected found");
    expect(result.viewModel.identity.offerId).toBe("900001");
    expect(result.viewModel.identity.storeId).toBe("lidl");
    expect(result.viewModel.shopping.offer.extracted_name).toBe("Máslo 250 g");
  });
});
