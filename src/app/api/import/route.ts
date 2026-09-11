import { NextResponse } from "next/server";
import {
  runImportBatch,
  type ImportProduct,
} from "@/lib/importOffers";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseUrlFromEnv } from "@/lib/supabaseEnv";

/**
 * POST /api/import
 * Body: { "products": [ ... ], "source"?: string, "meta"?: object }
 *
 * Volitelně: nastav IMPORT_SECRET v .env.local a pošli hlavičku:
 *   x-import-secret: <stejná hodnota>
 */
export async function GET() {
  return NextResponse.json({
    message:
      "POST = import dávky. GET na tomto URL je jen nápověda — historii importů viz GET /api/import/last",
    post: {
      method: "POST",
      path: "/api/import",
      bodyExample: {
        products: [
          { extracted_name: "…", store_id: "…" /* další pole dle ImportProduct */ },
        ],
        source: "optional",
        meta: { batch_no: "optional", note: "optional", source_url: "optional" },
      },
    },
    getLastImports: {
      method: "GET",
      path: "/api/import/last",
      description: "Poslední importy + počty raw / karanténa",
    },
    health: {
      method: "GET",
      path: "/api/health",
      description: "Kontrola Supabase + view offers_visible",
    },
    exportCsv: {
      method: "GET",
      path: "/api/offers/export",
      query:
        "?search=&store_id=&category=&sort=&brand_type=private_label|manufacturer|_null",
      description: "Export nabídek (stejné filtry jako homepage)",
    },
    apiIndex: {
      method: "GET",
      path: "/api",
      description: "JSON přehled všech API endpointů",
    },
    adminHub: {
      path: "/admin",
      description: "Přehled stránek admin + API",
    },
    headers: process.env.IMPORT_SECRET
      ? { "x-import-secret": "<IMPORT_SECRET z .env.local>" }
      : undefined,
  });
}

export async function POST(request: Request) {
  // Imports are the heaviest write path. Keep them disabled by default while the
  // production database is recovering from disk-I/O exhaustion.
  if (process.env.SUPABASE_SHED_IMPORT_WRITES !== "0") {
    return NextResponse.json(
      { error: "Import temporarily disabled during database recovery" },
      { status: 503 },
    );
  }

  const secret = process.env.IMPORT_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Import endpoint is not configured" },
      { status: 503 },
    );
  }
  const header = request.headers.get("x-import-secret");
  if (header !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = getSupabaseUrlFromEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Server import client is not configured" },
      { status: 503 },
    );
  }
  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("products" in body) ||
    !Array.isArray((body as { products: unknown }).products)
  ) {
    return NextResponse.json(
      { error: 'Body must be JSON: { "products": [ ... ], "source"?: string, "meta"?: object }' },
      { status: 400 },
    );
  }

  const { products, source, meta } = body as {
    products: ImportProduct[];
    source?: string;
    meta?: Record<string, unknown>;
  };

  try {
    const result = await runImportBatch(products, { source, meta }, supabase);
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Import failed";
    console.error(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
