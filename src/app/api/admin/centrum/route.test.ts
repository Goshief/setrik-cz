import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("admin command center route", () => {
  it("requires an admin session before it updates a store branch", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/admin/centrum/route.ts"), "utf8");
    const guard = route.indexOf('requireAdminApi("/api/admin/centrum", request)');
    const update = route.indexOf('.from("store_branches").update(');
    expect(guard).toBeGreaterThan(-1);
    expect(update).toBeGreaterThan(guard);
    expect(route).toContain("admin_list_content_entries");
    expect(route).toContain("detectPriceAnomaly");
    expect(route.indexOf("grant-admin")).toBeGreaterThan(guard);
    expect(route.indexOf('.from("admin_users").delete()')).toBeGreaterThan(guard);
    expect(route).toContain("Vlastní přístup si tady neodeberete.");
  });
});
