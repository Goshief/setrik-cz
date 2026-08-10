import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";

const { requireAdminApiMock, getDuplicateBetweenImportsDetailMock } = vi.hoisted(
  () => ({
    requireAdminApiMock: vi.fn(),
    getDuplicateBetweenImportsDetailMock: vi.fn(),
  }),
);

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/duplicateBetweenImportsDetail", () => ({
  getDuplicateBetweenImportsDetail: getDuplicateBetweenImportsDetailMock,
}));

import { GET } from "./route";

function makeNextRequest(url: string): NextRequest {
  return new NextRequest(url);
}

describe("/api/admin/duplicate-between-imports-details", () => {
  it("returns 401 for guests", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const response = await GET(
      makeNextRequest(
        "http://localhost/api/admin/duplicate-between-imports-details?duplicate_candidate_key=dck&store_id=tesco",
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
        "http://localhost/api/admin/duplicate-between-imports-details?duplicate_candidate_key=dck&store_id=tesco",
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
        "http://localhost/api/admin/duplicate-between-imports-details?store_id=tesco",
      ),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Missing required query parameters",
      required: ["duplicate_candidate_key", "store_id"],
    });
  });

  it("returns cross-import detail rows for an admin success flow", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateBetweenImportsDetailMock.mockResolvedValue([
      {
        id: "row-2",
        storeId: "tesco",
        extractedName: "Eidam 30 % plátky 100 g",
        normalizedName: "eidam 30 platky 100 g",
        duplicateCandidateKey: "dck_v1_eidam",
        packQty: 100,
        packUnit: "g",
        unitBase: "g",
        unitBaseQty: 100,
        priceTotal: 42.9,
        currency: "CZK",
        validFrom: "2026-04-05",
        validTo: "2026-04-08",
        importId: "import-b",
        insertedAt: "2026-04-05T10:00:00Z",
        batchNo: "102",
        importCreatedAt: "2026-04-05T10:00:00Z",
        sourceType: "flyer",
        sourceUrl: "https://example.com/b.pdf",
        note: "reimport",
      },
    ]);

    const response = await GET(
      makeNextRequest(
        "http://localhost/api/admin/duplicate-between-imports-details?duplicate_candidate_key=dck_v1_eidam&store_id=tesco",
      ),
    );

    expect(requireAdminApiMock).toHaveBeenCalledWith(
      "/api/admin/duplicate-between-imports-details",
    );
    expect(getDuplicateBetweenImportsDetailMock).toHaveBeenCalledWith(
      "dck_v1_eidam",
      "tesco",
      { tag: "server-auth-client" },
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      duplicateCandidateKey: "dck_v1_eidam",
      storeId: "tesco",
      count: 1,
      rows: [
        expect.objectContaining({
          id: "row-2",
          importId: "import-b",
          batchNo: "102",
        }),
      ],
    });
  });

  it("returns an empty but valid payload when a candidate group has no rows", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateBetweenImportsDetailMock.mockResolvedValue([]);

    const response = await GET(
      makeNextRequest(
        "http://localhost/api/admin/duplicate-between-imports-details?duplicate_candidate_key=missing-group&store_id=tesco",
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
