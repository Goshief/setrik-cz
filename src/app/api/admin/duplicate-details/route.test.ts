import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";

const { requireAdminApiMock, getDuplicateReportDetailMock } = vi.hoisted(
  () => ({
    requireAdminApiMock: vi.fn(),
    getDuplicateReportDetailMock: vi.fn(),
  }),
);

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/duplicateReportDetail", () => ({
  getDuplicateReportDetail: getDuplicateReportDetailMock,
}));

import { GET } from "./route";

function makeNextRequest(url: string): NextRequest {
  return new NextRequest(url);
}

describe("/api/admin/duplicate-details", () => {
  it("returns 401 for guests", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const response = await GET(
      makeNextRequest(
        "http://localhost/api/admin/duplicate-details?duplicate_candidate_key=dck&store_id=tesco",
      ),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 403 for authenticated non-admin users", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    const response = await GET(
      makeNextRequest(
        "http://localhost/api/admin/duplicate-details?duplicate_candidate_key=dck&store_id=tesco",
      ),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "Forbidden" });
  });

  it("returns 400 when required query params are missing", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });

    const response = await GET(
      makeNextRequest(
        "http://localhost/api/admin/duplicate-details?store_id=tesco",
      ),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Missing required query parameters",
      required: ["duplicate_candidate_key", "store_id"],
    });
  });

  it("returns duplicate detail rows for an admin success flow", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateReportDetailMock.mockResolvedValue([
      {
        id: "row-1",
        store_id: "tesco",
        extracted_name: "Eidam 30 % plátky 100 g",
        normalized_name: "eidam 30 platky 100 g",
        normalized_name_canonical: "eidam 30 platky",
        duplicate_candidate_key: "dck_v1_eidam_30_100g",
        brand: "Tesco",
        brand_canonical: "tesco",
        category: "Sýry",
        category_canonical: "syry",
        subcategory: "Plátkové sýry",
        subcategory_canonical: "platkove syry",
        price_total: 39.9,
        currency: "CZK",
        pack_qty: 100,
        pack_unit: "g",
        unit_base: "g",
        unit_base_qty: 100,
        unit_price_value: 0.399,
        unit_price_unit: "1 g",
        valid_from: "2026-04-01",
        valid_to: "2026-04-07",
        is_multipack: false,
        multipack_count: null,
        import_id: "import-1",
        review_status: "approved",
        review_reason: null,
        inserted_at: "2026-04-01T10:00:00Z",
      },
    ]);

    const response = await GET(
      makeNextRequest(
        "http://localhost/api/admin/duplicate-details?duplicate_candidate_key=dck_v1_eidam_30_100g&store_id=tesco",
      ),
    );

    expect(requireAdminApiMock).toHaveBeenCalledWith(
      "/api/admin/duplicate-details",
    );
    expect(getDuplicateReportDetailMock).toHaveBeenCalledWith(
      "dck_v1_eidam_30_100g",
      "tesco",
      { tag: "server-auth-client" },
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      duplicateCandidateKey: "dck_v1_eidam_30_100g",
      storeId: "tesco",
      count: 1,
      rows: [
        expect.objectContaining({
          id: "row-1",
          extracted_name: "Eidam 30 % plátky 100 g",
          duplicate_candidate_key: "dck_v1_eidam_30_100g",
        }),
      ],
    });
  });

  it("returns an empty but valid payload when a duplicate group has no rows", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateReportDetailMock.mockResolvedValue([]);

    const response = await GET(
      makeNextRequest(
        "http://localhost/api/admin/duplicate-details?duplicate_candidate_key=missing-group&store_id=tesco",
      ),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      duplicateCandidateKey: "missing-group",
      storeId: "tesco",
      count: 0,
      rows: [],
    });
  });
});
