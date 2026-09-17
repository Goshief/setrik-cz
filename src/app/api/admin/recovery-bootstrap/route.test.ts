import { beforeEach, describe, expect, it, vi } from "vitest";

const getSupabaseAdmin = vi.fn();
const countRecoveredOffers = vi.fn();

vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => getSupabaseAdmin(),
}));

vi.mock("@/lib/seedRecoveredCatalog", () => ({
  countRecoveredOffers: (...args: unknown[]) => countRecoveredOffers(...args),
}));

describe("/api/admin/recovery-bootstrap", () => {
  beforeEach(() => {
    getSupabaseAdmin.mockReset();
    countRecoveredOffers.mockReset();
  });

  it("keeps GET read-only and reports the database count", async () => {
    getSupabaseAdmin.mockReturnValue({ from: vi.fn() });
    countRecoveredOffers.mockResolvedValue(1);

    const { GET } = await import("./route");
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      populated: true,
      offers: 1,
      source: "database",
    });
  });

  it("reports an unavailable database honestly", async () => {
    getSupabaseAdmin.mockImplementation(() => {
      throw new Error("database unavailable");
    });

    const { GET } = await import("./route");
    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      ok: false,
      source: "unavailable",
    });
  });

  it("never writes the bundled demo catalog", async () => {
    const { POST } = await import("./route");
    const response = await POST();

    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({
      status: "disabled",
      message: "Bundled recovery catalog seeding is disabled.",
    });
    expect(getSupabaseAdmin).not.toHaveBeenCalled();
  });
});
