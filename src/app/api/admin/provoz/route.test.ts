import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("admin P0 route", () => {
  it("checks the admin session before it writes a publication or a price", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/admin/provoz/route.ts"), "utf8");
    const guard = route.indexOf('requireAdminApi("/api/admin/provoz", request)');
    const update = route.indexOf('.from("leaflet_documents").update(');
    expect(guard).toBeGreaterThan(-1);
    expect(update).toBeGreaterThan(guard);
    expect(route).toContain('action: "override"');
    expect(route).toContain("recordAdminChange");
  });
});
