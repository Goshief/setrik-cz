import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdminApiMock = vi.fn();
const loadAdminEditorDataMock = vi.fn();

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/loadAdminEditorData", () => ({
  loadAdminEditorData: loadAdminEditorDataMock,
}));

describe("/api/admin/editor-data", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@example.com" },
      correlationId: "corr-1",
    });
    loadAdminEditorDataMock.mockResolvedValue({
      homepageItems: [],
      realItems: [{ offerId: "1", title: "Máslo" }],
      debugItems: [],
      missingImageItems: [],
      featuredItems: [],
      hiddenItems: [],
      homepagePreviewCount: 0,
      publicHomepageCount: 0,
      homepageOrderUpdatedAt: null,
      homepageOrderHasDraft: false,
    });
  });

  it("returns 401 when the admin guard denies the request", async () => {
    requireAdminApiMock.mockResolvedValueOnce({
      ok: false,
      response: new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
      correlationId: "corr-deny",
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/admin/editor-data"));
    expect(response.status).toBe(401);
    expect(loadAdminEditorDataMock).not.toHaveBeenCalled();
  });

  it("returns 403 when an authenticated non-admin is denied", async () => {
    requireAdminApiMock.mockResolvedValueOnce({
      ok: false,
      response: new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
      correlationId: "corr-forbidden",
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/admin/editor-data"));
    expect(response.status).toBe(403);
    expect(loadAdminEditorDataMock).not.toHaveBeenCalled();
  });

  it("returns the catalog for an authorized admin", async () => {
    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/admin/editor-data"));
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json.realItems).toEqual([{ offerId: "1", title: "Máslo" }]);
    expect(loadAdminEditorDataMock).toHaveBeenCalledOnce();
  });
});
