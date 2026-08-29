import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("admin layout shell", () => {
  it("wraps /admin in the professional shell without catalog SSR", () => {
    const source = readFileSync(join(process.cwd(), "src/app/admin/layout.tsx"), "utf8");
    expect(source).toContain("AdminShell");
    expect(source).not.toContain("loadAdminEditorData");
    expect(source).not.toContain("fetchAllOffersForHome");
  });
});
