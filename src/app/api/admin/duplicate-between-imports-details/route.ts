import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getDuplicateBetweenImportsDetail } from "@/lib/duplicateBetweenImportsDetail";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const guard = await requireAdminApi(
    "/api/admin/duplicate-between-imports-details",
  );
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
    const rows = await getDuplicateBetweenImportsDetail(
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
        error: "Failed to fetch cross-import duplicate details",
        details: message,
      },
      { status: 500 },
    );
  }
}
