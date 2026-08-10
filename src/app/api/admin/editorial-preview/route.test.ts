import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireAdminApiMock,
  fetchEditorialPreviewMock,
  fetchEditorialPreviewItemMock,
} = vi.hoisted(() => ({
  requireAdminApiMock: vi.fn(),
  fetchEditorialPreviewMock: vi.fn(),
  fetchEditorialPreviewItemMock: vi.fn(),
}));

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/fetchEditorialPreview", () => ({
  fetchEditorialPreview: fetchEditorialPreviewMock,
  fetchEditorialPreviewItem: fetchEditorialPreviewItemMock,
}));

import { GET } from "./route";

describe("/api/admin/editorial-preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns admin guard response for unauthorized requests", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const response = await GET(
      new Request("http://localhost/api/admin/editorial-preview?limit=12"),
    );

    expect(response.status).toBe(401);
  });

  it("returns 200 and serialized preview rows", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@example.com" },
    });
    fetchEditorialPreviewMock.mockResolvedValue([
      { id: "offer-1", title: "Mleko" },
    ]);

    const response = await GET(
      new Request("http://localhost/api/admin/editorial-preview?limit=12"),
    );

    expect(fetchEditorialPreviewMock).toHaveBeenCalledWith(12);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual([
      { id: "offer-1", title: "Mleko" },
    ]);
  });

  it("returns one preview item when queue lookup is requested", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@example.com" },
    });
    fetchEditorialPreviewItemMock.mockResolvedValue({
      id: "offer-9",
      title: "Jogurt",
    });

    const response = await GET(
      new Request(
        "http://localhost/api/admin/editorial-preview?entityKey=family-key-9&queueItemId=9",
      ),
    );

    expect(fetchEditorialPreviewItemMock).toHaveBeenCalledWith({
      entityKey: "family-key-9",
      queueItemId: "9",
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      id: "offer-9",
      title: "Jogurt",
    });
  });
});
