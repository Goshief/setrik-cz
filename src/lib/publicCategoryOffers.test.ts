import { beforeEach, describe, expect, it, vi } from "vitest";

const admin = vi.fn();

vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => admin(),
}));

import { loadPublicCategoryOffers } from "./publicCategoryOffers";

function catalogResponse(result: { data: unknown[] | null; error: unknown }) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    range: () => Promise.resolve(result),
  };
  return { from: () => chain };
}

beforeEach(() => {
  admin.mockReset();
});

describe("loadPublicCategoryOffers", () => {
  it("keeps the category page up when offers_visible denies the reader", async () => {
    admin.mockReturnValue(
      catalogResponse({
        data: null,
        error: {
          code: "42501",
          details: null,
          hint: null,
          message: "permission denied for view offers_visible",
        },
      }),
    );

    const result = await loadPublicCategoryOffers("napoje", "2026-10-04");

    expect(result.unavailable).toBe(true);
    expect(result.offers).toEqual([]);
    expect(result.dataAsOfYmd).toBe("2026-10-04");
  });

  it("returns an empty category when the catalog has no rows", async () => {
    admin.mockReturnValue(catalogResponse({ data: [], error: null }));

    const result = await loadPublicCategoryOffers("napoje", "2026-10-04");

    expect(result.unavailable).toBe(false);
    expect(result.offers).toEqual([]);
  });

  it("stays available when the server catalog client is not configured", async () => {
    admin.mockImplementation(() => {
      throw new Error("Supabase admin klient není nakonfigurován");
    });

    const result = await loadPublicCategoryOffers("maso_ryby", "2026-10-04");

    expect(result.unavailable).toBe(true);
    expect(result.offers).toEqual([]);
  });
});
