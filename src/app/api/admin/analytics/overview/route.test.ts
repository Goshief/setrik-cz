import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdminApiMock = vi.fn();
const rpcMock = vi.fn();

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => ({
    rpc: rpcMock,
  }),
}));

describe("GET /api/admin/analytics/overview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@example.com" },
      supabase: {},
    });
    rpcMock.mockImplementation(async (name: string) => {
      if (name === "analytics_event_counts") {
        return {
          data: [
            { event_name: "page_view", event_count: 12, session_count: 4, visitor_count: 3 },
          ],
          error: null,
        };
      }
      if (name === "analytics_session_counts") {
        return {
          data: [{ session_count: 4, new_visitor_count: 2, returning_visitor_count: 2 }],
          error: null,
        };
      }
      return {
        data: [{ pathname: "/", page_views: 8, session_count: 3 }],
        error: null,
      };
    });
  });

  it("requires admin authorization before reading analytics tables", async () => {
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/admin/analytics/overview"));
    expect(requireAdminApiMock).toHaveBeenCalledWith(
      "/api/admin/analytics/overview",
      expect.any(Request),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      data: {
        configured: true,
        pageViews: 12,
        sessions: 4,
        visitors: 3,
        returningVisitors: 2,
      },
    });
  });

  it("renders an unconfigured empty state when the migration is missing", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { code: "PGRST205", message: "Could not find the table" },
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/admin/analytics/overview"));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      data: { configured: false, pageViews: 0, events: [], topPaths: [] },
    });
  });
});
