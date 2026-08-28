import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdminApiMock = vi.fn();

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/admin/dashboardMetrics", () => ({
  loadAdminDashboardMetrics: vi.fn(async () => ({
    generatedAt: "2026-08-28T00:00:00.000Z",
    databaseConnected: true,
    storageConnected: true,
    analyticsConfigured: false,
    kpis: [],
    latestImports: [],
    recentActivity: [],
    warnings: [],
    errors: [],
  })),
}));

describe("/api/admin/dashboard-metrics authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the nested unauthorized contract when the guard denies", async () => {
    const { adminFail } = await import("@/lib/admin/apiResponse");
    requireAdminApiMock.mockResolvedValueOnce({
      ok: false,
      response: adminFail("UNAUTHORIZED", "Unauthorized", { correlationId: "c1" }),
      correlationId: "c1",
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/admin/dashboard-metrics"));
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Unauthorized" },
    });
  });
});
