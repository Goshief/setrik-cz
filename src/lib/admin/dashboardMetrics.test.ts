import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseAdminTableState, serializeAdminTableState, tableRange } from "@/lib/admin/queryState";

describe("admin dashboard metric adapter contract", () => {
  it("loads counts without fetching the full catalog", () => {
    const source = readFileSync(join(process.cwd(), "src/lib/admin/dashboardMetrics.ts"), "utf8");
    expect(source).toContain('exactCount("offers_visible")');
    expect(source).toContain('count: "exact", head: true');
    expect(source).not.toContain("fetchAllOffersForHome");
    expect(source).not.toContain("loadAdminEditorData");
    expect(source).toContain('import "server-only"');
  });
});

describe("admin table URL state", () => {
  it("round-trips search, sort, and pagination", () => {
    const state = parseAdminTableState(new URLSearchParams("q=maslo&sort=title&dir=asc&page=2&pageSize=25"));
    expect(state.q).toBe("maslo");
    expect(state.sort).toBe("title");
    expect(tableRange(state)).toEqual({ from: 25, to: 49 });
    const serialized = serializeAdminTableState({ q: "maslo", sort: "title", dir: "asc", page: 2 });
    expect(serialized.get("q")).toBe("maslo");
    expect(serialized.get("page")).toBe("2");
  });
});
