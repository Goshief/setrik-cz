import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("admin leaflet route", () => {
  it("requires an admin session before writing a leaflet", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/admin/letaky/route.ts"), "utf8");
    const guard = route.indexOf('requireAdminApi("/api/admin/letaky", request)');
    const insert = route.indexOf('.from("leaflet_documents").insert(');
    expect(guard).toBeGreaterThan(-1);
    expect(insert).toBeGreaterThan(guard);
  });
});
