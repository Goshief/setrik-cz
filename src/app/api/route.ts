import { NextResponse } from "next/server";

/**
 * GET /api — přehled endpointů (bez tajnosti).
 */
export async function GET() {
  return NextResponse.json({
    service: "setrik",
    endpoints: [
      { method: "GET", path: "/api", description: "Tento přehled" },
      { method: "GET", path: "/api/health", description: "Supabase + offers_visible" },
      { method: "GET", path: "/api/health/metrics", description: "Metriky pipeline (input, blocked, duplicate)" },
      { method: "GET", path: "/api/import", description: "Nápověda k POST importu" },
      { method: "POST", path: "/api/import", description: "Import dávky" },
      { method: "GET", path: "/api/import/last", description: "Poslední importy (JSON)" },
      {
        method: "GET",
        path: "/api/offers/export",
        description:
          "Export CSV (query: search, store_id, category, sort, brand_type=private_label|manufacturer|_null)",
      },
    ],
    pages: {
      home: "/",
      admin: "/admin",
      adminLastImport: "/admin/last-import",
      adminDuplicateReport: "/admin/duplicate-report",
      adminDuplicateBetween: "/admin/duplicate-between-imports",
    },
  });
}
