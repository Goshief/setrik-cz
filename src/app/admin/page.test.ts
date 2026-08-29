import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("admin page SSR contract", () => {
  it("does not load the full offer catalog during the /admin document render", () => {
    const source = readFileSync(join(process.cwd(), "src/app/admin/page.tsx"), "utf8");
    expect(source).toContain("requireAdminPage");
    expect(source).toContain("loadAdminDashboardMetrics");
    expect(source).not.toContain("loadAdminEditorData");
    expect(source).not.toContain("listContentRegistryEntries");
    expect(source).not.toContain("Suspense");
  });
});
