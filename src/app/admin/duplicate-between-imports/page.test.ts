import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { requireAdminPageMock, getDuplicateBetweenImportsReportMock } = vi.hoisted(
  () => ({
    requireAdminPageMock: vi.fn(),
    getDuplicateBetweenImportsReportMock: vi.fn(),
  }),
);

vi.mock("@/lib/admin-guard", () => ({
  requireAdminPage: requireAdminPageMock,
}));

vi.mock("@/lib/duplicateBetweenImportsReport", () => ({
  getDuplicateBetweenImportsReport: getDuplicateBetweenImportsReportMock,
}));

vi.mock("@/lib/offerDisplay", () => ({
  formatDateCs: (value: string) => `fmt:${value}`,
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

import DuplicateBetweenImportsPage from "./page";

describe("DuplicateBetweenImportsPage", () => {
  it("denies guest access via login redirect", async () => {
    requireAdminPageMock.mockRejectedValue(
      new Error("REDIRECT:/prihlaseni?next=%2Fadmin%2Fduplicate-between-imports"),
    );

    await expect(DuplicateBetweenImportsPage()).rejects.toThrow(
      "REDIRECT:/prihlaseni?next=%2Fadmin%2Fduplicate-between-imports",
    );
  });

  it("denies authenticated non-admin access via forbidden redirect", async () => {
    requireAdminPageMock.mockRejectedValue(
      new Error(
        "REDIRECT:/prihlaseni?error=forbidden&next=%2Fadmin%2Fduplicate-between-imports",
      ),
    );

    await expect(DuplicateBetweenImportsPage()).rejects.toThrow(
      "REDIRECT:/prihlaseni?error=forbidden&next=%2Fadmin%2Fduplicate-between-imports",
    );
  });

  it("renders a two-import duplicate candidate for an admin", async () => {
    requireAdminPageMock.mockResolvedValue({
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateBetweenImportsReportMock.mockResolvedValue([
      {
        duplicate_candidate_key: "dck_v1_eidam",
        store_id: "tesco",
        cnt: 2,
        import_count: 2,
        first_valid_from: "2026-04-01",
        last_valid_to: "2026-04-08",
        imports: [
          {
            importId: "import-b",
            batchNo: "102",
            createdAt: "2026-04-05T10:00:00Z",
            sourceType: "flyer",
            sourceUrl: null,
            note: null,
            rowCount: 1,
          },
          {
            importId: "import-a",
            batchNo: "101",
            createdAt: "2026-04-01T10:00:00Z",
            sourceType: "flyer",
            sourceUrl: null,
            note: null,
            rowCount: 1,
          },
        ],
        sampleOffers: [
          {
            id: "row-1",
            extractedName: "Eidam 30 % plátky 100 g",
            normalizedName: "eidam 30 platky 100 g",
            priceTotal: 39.9,
            validFrom: "2026-04-01",
            validTo: "2026-04-07",
            importId: "import-a",
          },
        ],
      },
    ]);

    const jsx = await DuplicateBetweenImportsPage();
    const html = renderToStaticMarkup(jsx);

    expect(requireAdminPageMock).toHaveBeenCalledWith(
      "/admin/duplicate-between-imports",
    );
    expect(getDuplicateBetweenImportsReportMock).toHaveBeenCalledWith(200, {
      tag: "server-auth-client",
    });
    expect(html).toContain("Duplicate between imports");
    expect(html).toContain("same");
    expect(html).toContain("dck_v1_eidam");
    expect(html).toContain("import-b");
    expect(html).toContain("import-a");
    expect(html).toContain(
      "/admin/duplicate-between-imports/dck_v1_eidam/tesco",
    );
  });

  it("renders a stable empty state when no cross-import duplicates exist", async () => {
    requireAdminPageMock.mockResolvedValue({
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateBetweenImportsReportMock.mockResolvedValue([]);

    const jsx = await DuplicateBetweenImportsPage();
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain(
      "No duplicate candidates between imports were found. The report is empty, but the page is healthy.",
    );
  });
});
