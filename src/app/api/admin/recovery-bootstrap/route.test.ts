import { beforeEach, describe, expect, it, vi } from "vitest";

const getSupabaseAdmin = vi.fn();
const seedRecoveredCatalog = vi.fn();
const countRecoveredOffers = vi.fn();

vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => getSupabaseAdmin(),
}));

vi.mock("@/lib/seedRecoveredCatalog", () => ({
  seedRecoveredCatalog: (...args: unknown[]) => seedRecoveredCatalog(...args),
  countRecoveredOffers: (...args: unknown[]) => countRecoveredOffers(...args),
}));

describe("POST /api/admin/recovery-bootstrap", () => {
  beforeEach(() => {
    getSupabaseAdmin.mockReset();
    seedRecoveredCatalog.mockReset();
    countRecoveredOffers.mockReset();
  });

  it("seeds an empty recovered project", async () => {
    getSupabaseAdmin.mockReturnValue({ from: vi.fn() });
    seedRecoveredCatalog.mockResolvedValue({
      status: "seeded",
      offers: 24,
      branches: 4,
      leaflets: 6,
    });
    const { POST } = await import("./route");
    const response = await POST();
    const body = await response.json();
    expect(response.status).toBe(201);
    expect(body.status).toBe("seeded");
    expect(body.offers).toBe(24);
  });

  it("is a no-op when the catalog is already populated", async () => {
    getSupabaseAdmin.mockReturnValue({ from: vi.fn() });
    seedRecoveredCatalog.mockResolvedValue({
      status: "already_populated",
      offers: 24,
      branches: 4,
      leaflets: 6,
    });
    const { POST } = await import("./route");
    const response = await POST();
    expect(response.status).toBe(200);
    expect((await response.json()).status).toBe("already_populated");
  });

  it("keeps the Worker catalog available when the admin seed cannot write", async () => {
    getSupabaseAdmin.mockImplementation(() => {
      throw new Error("");
    });
    const { POST } = await import("./route");
    const response = await POST();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.status).toBe("bundled_fallback");
    expect(body.offers).toBe(24);
    expect(String(body.error)).toMatch(/empty_message|Error/);
  });
});
