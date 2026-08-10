import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getDuplicateReportDetail } from "@/lib/duplicateReportDetail";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/duplicate-details
 *
 * Query params:
 * - duplicate_candidate_key: string (required)
 * - store_id: string (required)
 *
 * Admin only. Vrací všechny offers_raw řádky pro danou duplicate skupinu.
 */
export async function GET(request: NextRequest) {
  const guard = await requireAdminApi("/api/admin/duplicate-details");
  if (!guard.ok) {
    return guard.response;
  }

  const { searchParams } = new URL(request.url);
  const duplicateCandidateKey = searchParams.get("duplicate_candidate_key");
  const storeId = searchParams.get("store_id");

  if (!duplicateCandidateKey || !storeId) {
    return NextResponse.json(
      {
        error: "Missing required query parameters",
        required: ["duplicate_candidate_key", "store_id"],
      },
      { status: 400 },
    );
  }

  try {
    const rows = await getDuplicateReportDetail(
      duplicateCandidateKey,
      storeId,
      guard.supabase,
    );

    return NextResponse.json({
      duplicateCandidateKey,
      storeId,
      count: rows.length,
      rows,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        error: "Failed to fetch duplicate details",
        details: message,
      },
      { status: 500 },
    );
  }
}
