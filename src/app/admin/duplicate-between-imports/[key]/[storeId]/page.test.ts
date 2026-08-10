import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { requireAdminPageMock, getDuplicateBetweenImportsDetailMock } = vi.hoisted(
  () => ({
    requireAdminPageMock: vi.fn(),
    getDuplicateBetweenImportsDetailMock: vi.fn(),
  }),
);

vi.mock("@/lib/admin-guard", () => ({
  requireAdminPage: requireAdminPageMock,
}));

vi.mock("@/lib/duplicateBetweenImportsDetail", () => ({
  getDuplicateBetweenImportsDetail: getDuplicateBetweenImportsDetailMock,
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

import DuplicateBetweenImportsDetailPage from "./page";

describe("DuplicateBetweenImportsDetailPage", () => {
  it("renders audit rows from offers_raw and imports for an admin", async () => {
    requireAdminPageMock.mockResolvedValue({
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateBetweenImportsDetailMock.mockResolvedValue([
      {
        id: "row-2",
        storeId: "tesco",
        extractedName: "Eidam 30 % plátky 100 g",
        normalizedName: "eidam 30 platky 100 g",
        duplicateCandidateKey: "dck_v1_eidam",
        packQty: 100,
        packUnit: "g",
        unitBase: "g",
        unitBaseQty: 100,
        priceTotal: 42.9,
        currency: "CZK",
        validFrom: "2026-04-05",
        validTo: "2026-04-08",
        importId: "import-b",
        insertedAt: "2026-04-05T10:00:00Z",
        batchNo: "102",
        importCreatedAt: "2026-04-05T10:00:00Z",
        sourceType: "flyer",
        sourceUrl: "https://example.com/b.pdf",
        note: "reimport",
      },
    ]);

    const jsx = await DuplicateBetweenImportsDetailPage({
      params: Promise.resolve({
        key: "dck_v1_eidam",
        storeId: "tesco",
      }),
    });
    const html = renderToStaticMarkup(jsx);

    expect(requireAdminPageMock).toHaveBeenCalledWith(
      "/admin/duplicate-between-imports",
    );
    expect(getDuplicateBetweenImportsDetailMock).toHaveBeenCalledWith(
      "dck_v1_eidam",
      "tesco",
      { tag: "server-auth-client" },
    );
    expect(html).toContain("Duplicate between imports detail");
    expect(html).toContain("import-b");
    expect(html).toContain("102");
    expect(html).toContain("Eidam 30 % plátky 100 g");
    expect(html).toContain("42.90 CZK");
    expect(html).toContain("Audit trail");
  });

  it("renders an empty state when the candidate group has no rows", async () => {
    requireAdminPageMock.mockResolvedValue({
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateBetweenImportsDetailMock.mockResolvedValue([]);

    const jsx = await DuplicateBetweenImportsDetailPage({
      params: Promise.resolve({
        key: "missing-group",
        storeId: "tesco",
      }),
    });
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain(
      "No cross-import rows were found for this candidate group.",
    );
  });
});
