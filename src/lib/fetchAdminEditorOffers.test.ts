import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ range: vi.fn(), select: vi.fn(), order: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => ({
    from: () => ({
      select: (columns: string) => {
        mocks.select(columns);
        const query = { order: (column: string, options: unknown) => { mocks.order(column, options); return query; }, range: mocks.range };
        return query;
      },
    }),
  }),
}));
import { fetchAdminEditorOffers } from "./fetchAdminEditorOffers";

beforeEach(() => { mocks.range.mockReset(); mocks.select.mockReset(); mocks.order.mockReset(); });
describe("admin editor catalog", () => {
  it("reads consecutive bounded pages and normalizes ids without dropping admin test rows", async () => {
    mocks.range
      .mockResolvedValueOnce({ data: Array.from({length: 200}, (_, i) => ({id: i + 1})), error: null })
      .mockResolvedValueOnce({ data: [{id: 201, extracted_name: "INTERNAL_TEST"}], error: null });
    const rows = await fetchAdminEditorOffers();
    expect(rows).toHaveLength(201);
    expect(rows[200].id).toBe("201");
    expect(mocks.range.mock.calls).toEqual([[0,199],[200,399]]);
    expect(mocks.order.mock.calls.slice(0, 2)).toEqual([["valid_from", { ascending: false }], ["id", { ascending: false }]]);
  });
  it("fails on a later page instead of returning partial data", async () => {
    mocks.range
      .mockResolvedValueOnce({ data: Array.from({length: 200}, (_, i) => ({id: i + 1})), error: null })
      .mockResolvedValueOnce({ data: null, error: {code:"42501",message:"permission denied"} });
    await expect(fetchAdminEditorOffers()).rejects.toMatchObject({ code: "42501" });
  });
  it("marks a catalog above the editor limit unavailable instead of silently truncating", async () => {
    mocks.range.mockImplementation(async (start: number) => ({
      data: Array.from({length: 200}, (_, i) => ({id: start + i + 1})), error: null,
    }));
    await expect(fetchAdminEditorOffers()).rejects.toMatchObject({code: "ADMIN_CATALOG_LIMIT"});
    expect(mocks.range).toHaveBeenCalledTimes(26);
  });
});
