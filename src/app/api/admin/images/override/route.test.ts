import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdminApiMock = vi.fn();
const deleteEqMock = vi.fn();
const insertMock = vi.fn();

function queryMock() {
  return {
    delete: vi.fn(() => ({
      eq: vi.fn(() => ({
        eq: deleteEqMock,
      })),
    })),
    insert: insertMock,
  };
}

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

describe("/api/admin/images/override", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deleteEqMock.mockResolvedValue({ error: null });
    insertMock.mockResolvedValue({ error: null });
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@example.com" },
      supabase: {
        from: vi.fn((table: string) => {
          if (table === "admin_users") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: { role: "owner" }, error: null }),
                }),
              }),
            };
          }
          return queryMock();
        }),
      },
    });
  });

  it("saves an offer-scoped image override without writing offers_raw", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/images/override", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scope: "offer",
          offerId: "123",
          imageUrl: "https://example.test/product.png",
          imageAlt: "Produkt",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: "offer",
        offer_id: 123,
        image_url: "https://example.test/product.png",
        hide_image: false,
      }),
    );
    expect(requireAdminApiMock.mock.results).toHaveLength(1);
  });

  it("can hide an image through offer_image_overrides", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/images/override", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scope: "entity",
          entityKey: "horcice-plnotucna",
          hideImage: true,
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: "entity",
        entity_key: "horcice-plnotucna",
        image_url: null,
        hide_image: true,
      }),
    );
  });
});
