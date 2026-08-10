import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { requireAdminPageMock, getDuplicateReportMock } = vi.hoisted(() => ({
  requireAdminPageMock: vi.fn(),
  getDuplicateReportMock: vi.fn(),
}));

vi.mock("@/lib/admin-guard", () => ({
  requireAdminPage: requireAdminPageMock,
}));

vi.mock("@/lib/duplicateReport", () => ({
  getDuplicateReport: getDuplicateReportMock,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: ReactNode;
  }) => createElement("a", { href }, children),
}));

import DuplicateReportAdminPage from "./page";

describe("DuplicateReportAdminPage", () => {
  it("denies guest access via admin redirect", async () => {
    requireAdminPageMock.mockRejectedValue(
      new Error("REDIRECT:/prihlaseni?next=%2Fadmin%2Fduplicate-report"),
    );

    await expect(DuplicateReportAdminPage()).rejects.toThrow(
      "REDIRECT:/prihlaseni?next=%2Fadmin%2Fduplicate-report",
    );
  });

  it("denies authenticated non-admin access via forbidden redirect", async () => {
    requireAdminPageMock.mockRejectedValue(
      new Error(
        "REDIRECT:/prihlaseni?error=forbidden&next=%2Fadmin%2Fduplicate-report",
      ),
    );

    await expect(DuplicateReportAdminPage()).rejects.toThrow(
      "REDIRECT:/prihlaseni?error=forbidden&next=%2Fadmin%2Fduplicate-report",
    );
  });

  it("renders duplicate groups for an authenticated admin", async () => {
    requireAdminPageMock.mockResolvedValue({
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateReportMock.mockResolvedValue([
      {
        duplicate_candidate_key: "dck_v1_eidam_30_100g",
        store_id: "tesco",
        cnt: 3,
        first_valid_from: "2026-04-01",
        last_valid_to: "2026-04-07",
      },
    ]);

    const jsx = await DuplicateReportAdminPage();
    const html = renderToStaticMarkup(jsx);

    expect(requireAdminPageMock).toHaveBeenCalledWith("/admin/duplicate-report");
    expect(getDuplicateReportMock).toHaveBeenCalledWith(100, {
      tag: "server-auth-client",
    });
    expect(html).toContain("Duplicate report");
    expect(html).toContain("dck_v1_eidam_30_100g");
    expect(html).toContain("tesco");
    expect(html).toContain(">3<");
    expect(html).toContain(
      "/admin/duplicate-report/dck_v1_eidam_30_100g/tesco",
    );
  });

  it("renders a stable empty state when no duplicate groups exist", async () => {
    requireAdminPageMock.mockResolvedValue({
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateReportMock.mockResolvedValue([]);

    const jsx = await DuplicateReportAdminPage();
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain("Žádné duplicity.");
  });
});
