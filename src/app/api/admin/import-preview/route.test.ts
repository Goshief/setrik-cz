import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("import preview route", () => {
  it("previews a batch without calling the write importer", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/admin/import-preview/route.ts"), "utf8");
    const guard = route.indexOf('requireAdminCapability("/api/admin/import-preview", request, "imports.preview")');
    expect(guard).toBeGreaterThan(-1);
    expect(route).toContain("previewImportBatch");
    expect(route).not.toContain("runImportBatch");
    expect(route).toContain("saved: false");
  });
});
