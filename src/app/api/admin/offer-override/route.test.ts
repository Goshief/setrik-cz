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
      correlationId: "corr-1",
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

  it("uses inclusive offer validity as the campaign window for simple featured offers", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/offer-override", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          offerId: "439",
          entityKey: "chleb-konzumni",
          title: "Chleb Konzumni",
          featured: true,
          visible: true,
          validFrom: "2026-05-17",
          validTo: "2026-10-10",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(upsertProductEditorialOverrideMock).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          featured: true,
          featured_starts_at: "2026-05-17T00:00:00.000Z",
          featured_ends_at: "2026-10-11T00:00:00.000Z",
        }),
      }),
    );
  });

  it("returns a JSON error when persistence validation fails", async () => {
    upsertProductEditorialOverrideMock.mockRejectedValueOnce(
      new Error("Featured placement validation failed"),
    );
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/offer-override", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          offerId: "439",
          entityKey: "chleb-konzumni",
          featured: true,
          visible: true,
        }),
      }),
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe("Featured placement validation failed");
    expect(json.correlationId).toBeDefined();
  });
});
