import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdminApi = vi.fn();
const loadAnalyticsOverview = vi.fn();

vi.mock("@/lib/admin-guard", () => ({ requireAdminApi }));
vi.mock("@/lib/admin/analytics/overview", () => ({ loadAnalyticsOverview }));

describe("GET /api/admin/analytics/overview authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ["UNAUTHORIZED", 401],
    ["FORBIDDEN", 403],
  ] as const)("returns %s without querying analytics", async (code, status) => {
    const { adminFail } = await import("@/lib/admin/apiResponse");
    requireAdminApi.mockResolvedValueOnce({
      ok: false,
      response: adminFail(code, code === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden"),
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/admin/analytics/overview"));
    expect(response.status).toBe(status);
    expect(loadAnalyticsOverview).not.toHaveBeenCalled();
  });
});
