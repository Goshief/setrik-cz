/**
 * Ingest aktuálních letáků retailerů do Storage + leaflet_documents.
 *
 * Výchozí režim je dry-run (žádné zápisy). --apply zapíše přes service role.
 *
 *   npx tsx scripts/ingest-leaflets.ts
 *   npx tsx scripts/ingest-leaflets.ts --retailer=lidl
 *   npx tsx scripts/ingest-leaflets.ts --apply --as-of=2026-09-04
 */
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../.env.local") });
config({ path: resolve(__dirname, "../.env") });

import { todayYmdInPrague } from "../src/lib/pragueDate";
import { getSupabaseServiceRoleKeyFromEnv, getSupabaseUrlFromEnv } from "../src/lib/supabaseEnv";
import { createPdftoppmCoverRenderer } from "../src/lib/leafletIngest/cover";
import {
  adapterById,
  ingestAllRetailers,
  LEAFLET_RETAILERS,
} from "../src/lib/leafletIngest/pipeline";
import {
  createServiceRoleClient,
  createSupabaseLeafletLookup,
  createSupabaseLeafletWriter,
} from "../src/lib/leafletIngest/supabaseWriter";
import { createFetchHttpGet } from "../src/lib/leafletIngest/testing";
import type { IngestMode, RetailerIngestResult } from "../src/lib/leafletIngest/types";

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function argValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0) return process.argv[idx + 1];
  return undefined;
}

function summarize(results: RetailerIngestResult[]): void {
  for (const result of results) {
    console.log(`\n[${result.retailerId}] listings: ${result.listingUrls.join(" | ")}`);
    if (result.needsLiveSelector) {
      console.log(`  note: ${result.needsLiveSelector}`);
    }
    if (result.items.length === 0) {
      console.log("  (žádné letáky)");
      continue;
    }
    for (const item of result.items) {
      const validity =
        item.validFrom && item.validTo
          ? `${item.validFrom}–${item.validTo}`
          : "validity=unknown";
      console.log(
        `  ${item.action} ${item.internalLeafletKey || "(none)"} ${validity} pdf=${item.pdfUrl ? "yes" : "no"} pages=${item.pageCount ?? "null"} publishable=${item.publishable}`,
      );
      if (item.notes.length > 0 && (item.action === "failed" || item.action.startsWith("skipped"))) {
        console.log(`    ${item.notes.slice(0, 4).join("; ")}`);
      }
    }
  }
}

async function main(): Promise<void> {
  if (hasFlag("apply") && hasFlag("dry-run")) {
    throw new Error("Zvolte jen jedno z --apply / --dry-run.");
  }
  let mode: IngestMode = hasFlag("apply") ? "apply" : "dry-run";
  const retailer = argValue("retailer");
  const storeId = argValue("kaufland-store") ?? argValue("store-id");
  const asOf = argValue("as-of") ?? todayYmdInPrague();
  const includeFuture = hasFlag("include-future");
  const adapters = retailer
    ? [adapterById(retailer)].filter((item): item is NonNullable<typeof item> => item != null)
    : LEAFLET_RETAILERS;
  if (retailer && adapters.length === 0) {
    throw new Error(
      `Neznámý retailer "${retailer}". Dostupné: ${LEAFLET_RETAILERS.map((item) => item.retailerId).join(", ")}`,
    );
  }

  const extras = storeId ? { storeId } : undefined;
  const get = createFetchHttpGet();
  const asOfYmd = includeFuture ? undefined : asOf;

  const hasServiceRole = Boolean(getSupabaseServiceRoleKeyFromEnv());
  const hasUrl = Boolean(getSupabaseUrlFromEnv());
  if (mode === "apply" && (!hasServiceRole || !hasUrl)) {
    console.error(
      "APPLY blocked: SUPABASE_SERVICE_ROLE_KEY is not configured in this environment. Running public discovery+download dry-run instead. No leaflet_documents rows will be invented.",
    );
    mode = "dry-run";
  }

  if (mode === "dry-run") {
    console.log(
      `leaflet ingest: dry-run as-of=${asOf}${includeFuture ? " (include-future)" : " (current-only)"} (žádné zápisy do Storage/DB)`,
    );
    const results = await ingestAllRetailers({
      mode,
      get,
      extras,
      retailers: adapters,
      asOfYmd,
    });
    summarize(results);
    if (hasFlag("apply") && !hasServiceRole) {
      process.exitCode = 2;
    }
    return;
  }

  console.log(
    `leaflet ingest: APPLY as-of=${asOf}${includeFuture ? " (include-future)" : " (current-only)"} (service-role writes)`,
  );
  const client = createServiceRoleClient();
  const results = await ingestAllRetailers({
    mode,
    get,
    extras,
    retailers: adapters,
    lookup: createSupabaseLeafletLookup(client),
    writer: createSupabaseLeafletWriter(client),
    coverRenderer: createPdftoppmCoverRenderer(),
    asOfYmd,
  });
  summarize(results);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
