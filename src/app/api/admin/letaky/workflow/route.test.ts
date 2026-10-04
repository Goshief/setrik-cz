import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("leaflet workflow route", () => {
  it("checks a publish or restore permission before writing", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/admin/letaky/workflow/route.ts"), "utf8");
    const guard = route.indexOf("requireAdminCapability(");
    const update = route.indexOf('.from("leaflet_documents").update(');
    expect(guard).toBeGreaterThan(-1);
    expect(update).toBeGreaterThan(guard);
    expect(route).toContain('"leaflets.publish"');
    expect(route).toContain('"history.restore"');
    expect(route).toContain("applyLeafletRestore");
  });
});
