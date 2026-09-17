import { describe, expect, it, vi } from "vitest";
import {
  RECOVERY_BRANCHES,
  RECOVERY_LEAFLETS,
  RECOVERY_OFFERS,
  RECOVERY_VALID_FROM,
  RECOVERY_VALID_TO,
} from "@/lib/recoveryCatalog";
import { seedRecoveredCatalog } from "@/lib/seedRecoveredCatalog";

describe("recovery catalog", () => {
  it("covers the live recovery week with leaflet-only grocery offers", () => {
    expect(RECOVERY_BRANCHES).toHaveLength(4);
    expect(RECOVERY_BRANCHES.every((row) => row.id.startsWith("c0ffeeee-b00"))).toBe(
      true,
    );
    expect(new Set(RECOVERY_BRANCHES.map((row) => row.retailer_id))).toEqual(
      new Set(["lidl", "kaufland", "albert"]),
    );
    expect(RECOVERY_LEAFLETS).toHaveLength(6);
    expect(RECOVERY_OFFERS.length).toBeGreaterThanOrEqual(20);
    expect(RECOVERY_OFFERS.every((row) => row.source_type === "leaflet")).toBe(
      true,
    );
    expect(
      RECOVERY_OFFERS.every(
        (row) =>
          row.valid_from <= "2026-09-16" && row.valid_to >= "2026-09-16",
      ),
    ).toBe(true);
    expect(RECOVERY_VALID_FROM < RECOVERY_VALID_TO).toBe(true);
    const leafletIds = new Set(RECOVERY_LEAFLETS.map((row) => row.id));
    expect(
      RECOVERY_OFFERS.every((row) => leafletIds.has(row.leaflet_id)),
    ).toBe(true);
  });
});

describe("seedRecoveredCatalog", () => {
  it("skips insert when the recovered project already has offers", async () => {
    const from = vi.fn(() => ({
      select: vi.fn(() =>
        Promise.resolve({ count: 12, error: null }),
      ),
    }));
    const result = await seedRecoveredCatalog({ from } as never);
    expect(result.status).toBe("already_populated");
    expect(result.offers).toBe(12);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("inserts branches, leaflets and offers into an empty project", async () => {
    const upsert = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: null });
    const insert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn((table: string) => {
      if (table === "offers_raw") {
        return {
          select: vi.fn(() => Promise.resolve({ count: 0, error: null })),
          insert,
        };
      }
      return { upsert };
    });

    const result = await seedRecoveredCatalog({ from } as never);
    expect(result).toEqual({
      status: "seeded",
      offers: RECOVERY_OFFERS.length,
      branches: RECOVERY_BRANCHES.length,
      leaflets: RECOVERY_LEAFLETS.length,
    });
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0]?.[0]).toHaveLength(RECOVERY_OFFERS.length);
  });
});
