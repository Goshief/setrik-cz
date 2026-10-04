import { NextResponse } from "next/server";
import { finiteCatalogNumber, inspectCatalogQuality, type CatalogQualityRow } from "@/lib/offerQualityCheck";
import { requireAdminCapability } from "@/lib/requireAdminCapability";
import { todayYmdInPrague } from "@/lib/pragueDate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function rowFromUnknown(value: unknown): CatalogQualityRow | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = String(row.id ?? "").trim();
  if (!id) return null;
  const validTo = typeof row.validTo === "string" ? row.validTo.slice(0, 10) : null;
  return {
    id,
    title: typeof row.title === "string" ? row.title : "",
    price: finiteCatalogNumber(row.price),
    unitPrice: finiteCatalogNumber(row.unitPrice),
    packQuantity: finiteCatalogNumber(row.packQuantity),
    packUnit: typeof row.packUnit === "string" && row.packUnit.trim() ? row.packUnit.trim() : null,
    imageUrl: typeof row.imageUrl === "string" && row.imageUrl.trim() ? row.imageUrl.trim() : null,
    validTo,
    loyaltyPrice: finiteCatalogNumber(row.loyaltyPrice),
    standardPrice: finiteCatalogNumber(row.standardPrice),
  };
}

export async function POST(request: Request) {
  const guard = await requireAdminCapability("/api/admin/data-check", request, "data.check");
  if (!guard.ok) return guard.response;
  let body: { offers?: unknown; today?: unknown };
  try {
    body = await request.json() as { offers?: unknown; today?: unknown };
  } catch {
    return NextResponse.json({ error: "Kontrolu se nepodařilo přečíst." }, { status: 400 });
  }
  if (!Array.isArray(body.offers)) return NextResponse.json({ error: "Pošlete pole offers." }, { status: 400 });
  const offers = body.offers.flatMap((item) => {
    const row = rowFromUnknown(item);
    return row ? [row] : [];
  });
  const today = typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : todayYmdInPrague();
  const issues = inspectCatalogQuality(offers, today);
  return NextResponse.json({
    ok: true,
    today,
    issueCount: issues.length,
    issues: issues.slice(0, 100),
  });
}
