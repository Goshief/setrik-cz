import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdminApiMock = vi.fn();
const upsertOfferAdminOverrideMock = vi.fn();
const upsertProductEditorialOverrideMock = vi.fn();
const loadOfferAdminOverrideDetailMock = vi.fn();

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/offerAdminOverrides", () => ({
  loadOfferAdminOverride: vi.fn(),
  upsertOfferAdminOverride: upsertOfferAdminOverrideMock,
}));

vi.mock("@/lib/offerEditorial", () => ({
  upsertProductEditorialOverride: upsertProductEditorialOverrideMock,
}));

vi.mock("@/lib/offerAdminOverrideDetail", () => ({
  loadOfferAdminOverrideDetail: loadOfferAdminOverrideDetailMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

describe("/api/admin/offer-override", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@example.com" },
      supabase: {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data: { admin_override_payload: {} },
                error: null,
              })),
            })),
          })),
        })),
      },
    });
    loadOfferAdminOverrideDetailMock.mockResolvedValue({
      offerId: "offer-weak",
      imageUrl: null,
      productTypeKey: null,
    });
  });

  it("does not persist card images via offer-override (images use offer_image_overrides)", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/offer-override", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          offerId: "offer-weak",
          entityKey: "unknown-product",
          title: "Neznamy produkt",
          imageUrl: "brokolice.png",
          matchingKeyOverride: "",
          matchingExplanation: "",
          visible: true,
        }),
      }),
    );
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(upsertOfferAdminOverrideMock).toHaveBeenCalledWith(
      expect.objectContaining({
        offerId: "offer-weak",
        imageUrl: null,
      }),
    );
    expect(upsertProductEditorialOverrideMock).toHaveBeenCalledWith(
      expect.objectContaining({
        entityKey: "unknown-product",
        payload: expect.not.objectContaining({
          image_url: expect.anything(),
        }),
      }),
    );
  });
});
