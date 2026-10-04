import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("admin leaflet route", () => {
  it("requires an admin session before writing a leaflet", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/admin/letaky/route.ts"), "utf8");
    const guard = route.indexOf('requireAdminCapability("/api/admin/letaky", request, "leaflets.write")');
    const insert = route.indexOf('.from("leaflet_documents").insert(');
    const update = route.indexOf('.from("leaflet_documents").update(');
    expect(guard).toBeGreaterThan(-1);
    expect(insert).toBeGreaterThan(guard);
    expect(update).toBeGreaterThan(guard);
    expect(route).toContain('rpc("admin_list_leaflet_documents")');
  });
});
