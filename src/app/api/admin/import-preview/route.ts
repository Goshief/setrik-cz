import { NextResponse } from "next/server";
import { previewImportBatch } from "@/lib/importPreview";
import type { ImportProduct } from "@/lib/importClassify";
import { requireAdminCapability } from "@/lib/requireAdminCapability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const guard = await requireAdminCapability("/api/admin/import-preview", request, "imports.preview");
  if (!guard.ok) return guard.response;

  let body: { products?: unknown };
  try {
    body = await request.json() as { products?: unknown };
  } catch {
    return NextResponse.json({ error: "Náhled se nepodařilo přečíst." }, { status: 400 });
  }
  if (!Array.isArray(body.products)) {
    return NextResponse.json({ error: "Pošlete pole products." }, { status: 400 });
  }
  if (body.products.length > 500) {
    return NextResponse.json({ error: "Náhled umí najednou nejvýš 500 řádků." }, { status: 400 });
  }
  const products = body.products.filter((item): item is ImportProduct => Boolean(item) && typeof item === "object" && !Array.isArray(item));
  if (products.length !== body.products.length) {
    return NextResponse.json({ error: "Každý řádek importu musí být objekt." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, preview: previewImportBatch(products), saved: false });
}
