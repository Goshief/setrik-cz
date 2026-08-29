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

  it("keeps executive analytics progressive instead of adding analytics queries to SSR", () => {
    const page = readFileSync(join(process.cwd(), "src/app/admin/page.tsx"), "utf8");
    const view = readFileSync(
      join(process.cwd(), "src/components/admin/AdminDashboardView.tsx"),
      "utf8",
    );
    const panel = readFileSync(
      join(process.cwd(), "src/components/admin/analytics/ExecutiveAnalyticsPanel.tsx"),
      "utf8",
    );
    expect(view).toContain("ExecutiveAnalyticsPanel");
    expect(panel).toContain("/api/admin/analytics/overview");
    expect(page).not.toContain("loadAnalyticsOverview");
  });
});
