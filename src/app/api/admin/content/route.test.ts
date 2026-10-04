import { describe, expect, it, vi, beforeEach } from "vitest";

const requireAdminApi = vi.fn();
const upsertContentEntry = vi.fn();
const listContentRegistryEntries = vi.fn();

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: (...args: unknown[]) => requireAdminApi(...args),
}));

vi.mock("@/lib/content", async () => {
  const actual = await vi.importActual<typeof import("@/lib/content")>("@/lib/content");
  return {
    ...actual,
    upsertContentEntry: (...args: unknown[]) => upsertContentEntry(...args),
    listContentRegistryEntries: (...args: unknown[]) => listContentRegistryEntries(...args),
    setContentSeo: vi.fn(),
    rollbackContentEntry: vi.fn(),
    listContentHistory: vi.fn(),
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (callback: (...args: unknown[]) => unknown) => callback,
}));

describe("/api/admin/content", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("odmítne zápis bez admin session (401/403)", async () => {
    requireAdminApi.mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
    });
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentKey: "home.landing.hero_title",
          action: "publish",
          value: "X",
        }),
      }),
    );
    expect(response.status).toBe(401);
    expect(upsertContentEntry).not.toHaveBeenCalled();
  });

  it("při admin zápisu volá validovanou službu s expectedUpdatedAt", async () => {
    requireAdminApi.mockResolvedValue({
      ok: true,
      user: { id: "u1", email: "admin@example.com" },
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { role: "content" }, error: null }),
            }),
          }),
        }),
      },
    });
    upsertContentEntry.mockResolvedValue({ updatedAt: "2026-01-01T00:00:00.000Z" });
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentKey: "home.landing.hero_title",
          action: "draft",
          value: "Koncept",
          expectedUpdatedAt: null,
        }),
      }),
    );
    expect(response.status).toBe(200);
    expect(upsertContentEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        contentKey: "home.landing.hero_title",
        action: "draft",
        value: "Koncept",
        expectedUpdatedAt: null,
        actorUserId: "u1",
      }),
    );
  });
});
