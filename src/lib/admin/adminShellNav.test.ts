import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ADMIN_NAV_GROUPS, ADMIN_NAV_ITEMS, findAdminNavItem, searchAdminNav } from "@/lib/admin/nav";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";
import { AdminEmptyState } from "@/components/admin/ui/AdminFeedback";
import { AdminTable } from "@/components/admin/ui/AdminTable";
import { placeholderCopy } from "@/lib/admin/nav";

describe("admin shell navigation", () => {
  it("registers every requested IA group", () => {
    const ids = ADMIN_NAV_GROUPS.map((group) => group.id);
    expect(ids).toEqual([
      "overview",
      "analytics",
      "data",
      "content",
      "growth",
      "users",
      "operations",
      "engineering",
      "administration",
    ]);
    expect(ADMIN_NAV_ITEMS.length).toBeGreaterThan(40);
    expect(findAdminNavItem("/admin")?.label).toBe("Dashboard");
    expect(searchAdminNav("quarant", 5).some((item) => item.href === "/admin/quarantine")).toBe(true);
  });

  it("renders a dashboard from supplied real metrics only", () => {
    const html = renderToStaticMarkup(
      createElement(AdminDashboardView, {
        data: {
          generatedAt: "2026-08-28T00:00:00.000Z",
          databaseConnected: true,
          storageConnected: true,
          analyticsConfigured: false,
          kpis: [
            {
              id: "visible-offers",
              label: "Visible offers",
              value: 53,
              source: "offers_visible",
              available: true,
            },
          ],
          latestImports: [],
          recentActivity: [],
          warnings: [],
          errors: [],
        },
      }),
    );
    expect(html).toContain("Visible offers");
    expect(html).toContain("53");
    expect(html).toContain("Zdroj: offers_visible");
    expect(html).toContain("Analytics not configured yet");
    expect(html).not.toContain("users online");
  });

  it("renders not-configured copy without invented records", () => {
    const copy = placeholderCopy("not_configured");
    const html = renderToStaticMarkup(
      createElement(AdminEmptyState, {
        title: copy.title,
        message: copy.body,
      }),
    );
    expect(html).toContain("Not configured");
    const table = renderToStaticMarkup(
      createElement(AdminTable<{ id: string; name: string }>, {
        columns: [{ id: "name", header: "Název", render: (row) => row.name }],
        rows: [{ id: "1", name: "Máslo" }],
      }),
    );
    expect(table).toContain("Máslo");
  });
});
