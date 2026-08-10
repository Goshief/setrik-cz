import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { requireAdminPageMock, getDuplicateReportDetailMock } = vi.hoisted(
  () => ({
    requireAdminPageMock: vi.fn(),
    getDuplicateReportDetailMock: vi.fn(),
  }),
);

vi.mock("@/lib/admin-guard", () => ({
  requireAdminPage: requireAdminPageMock,
}));

vi.mock("@/lib/duplicateReportDetail", () => ({
  getDuplicateReportDetail: getDuplicateReportDetailMock,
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

import DuplicateDetailPage from "./page";

describe("DuplicateDetailPage", () => {
  it("renders duplicate rows with audit fields for an admin", async () => {
    requireAdminPageMock.mockResolvedValue({
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateReportDetailMock.mockResolvedValue([
      {
        id: "row-1",
        store_id: "tesco",
        extracted_name: "Eidam 30 % platky 100 g",
        normalized_name: "eidam 30 platky 100 g",
        normalized_name_canonical: "eidam 30 platky",
        duplicate_candidate_key: "dck_v1_eidam_30_100g",
        brand: "Tesco",
        brand_canonical: "tesco",
        category: "Syry",
        category_canonical: "syry",
        subcategory: "Platkove syry",
        subcategory_canonical: "platkove syry",
        price_total: 39.9,
        currency: "CZK",
        pack_qty: 100,
        pack_unit: "g",
        unit_base: "g",
        unit_base_qty: 100,
        unit_price_value: 0.399,
        unit_price_unit: "1 g",
        valid_from: "2026-04-01",
        valid_to: "2026-04-07",
        is_multipack: false,
        multipack_count: null,
        import_id: "import-1",
        review_status: "approved",
        review_reason: null,
        pipeline_version: "v5_promo_runtime",
        pipeline_note: "{\"phase\":\"phase_1_to_7_complete\"}",
        inserted_at: "2026-04-01T10:00:00Z",
      },
    ]);

    const jsx = await DuplicateDetailPage({
      params: Promise.resolve({
        key: "dck_v1_eidam_30_100g",
        storeId: "tesco",
      }),
    });
    const html = renderToStaticMarkup(jsx);

    expect(getDuplicateReportDetailMock).toHaveBeenCalledWith(
      "dck_v1_eidam_30_100g",
      "tesco",
      { tag: "server-auth-client" },
    );
    expect(html).toContain("Duplicate - detail skupiny");
    expect(html).toContain("Eidam 30 % platky 100 g");
    expect(html).toContain("eidam 30 platky 100 g");
    expect(html).toContain("Tesco");
    expect(html).toContain("39.90 CZK");
    expect(html).toContain("v5_promo_runtime");
    expect(html).toContain("phase_1_to_7_complete");
    expect(html).toContain("import-1");
  });

  it("renders an empty state when the selected duplicate group has no rows", async () => {
    requireAdminPageMock.mockResolvedValue({
      supabase: { tag: "server-auth-client" },
      user: { id: "admin-1", email: "admin@example.com" },
    });
    getDuplicateReportDetailMock.mockResolvedValue([]);

    const jsx = await DuplicateDetailPage({
      params: Promise.resolve({
        key: "missing-group",
        storeId: "tesco",
      }),
    });
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain("Zadne nabidky v teto skupine.");
  });
});
