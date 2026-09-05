/** Current leaflet ingest. Dry-run by default; --apply requires service role. */
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../.env.local") }); config({ path: resolve(__dirname, "../.env") });

import { todayYmdInPrague } from "../src/lib/pragueDate";
import { getSupabaseServiceRoleKeyFromEnv, getSupabaseUrlFromEnv } from "../src/lib/supabaseEnv";
import { createPdftoppmCoverRenderer } from "../src/lib/leafletIngest/cover";
import { adapterById, ingestAllRetailers, LEAFLET_RETAILERS } from "../src/lib/leafletIngest/pipeline";
import { createServiceRoleClient, createSupabaseLeafletLookup, createSupabaseLeafletWriter } from "../src/lib/leafletIngest/supabaseWriter";
import { createFetchHttpGet } from "../src/lib/leafletIngest/testing";
import type { IngestMode, RetailerIngestResult } from "../src/lib/leafletIngest/types";

function hasFlag(name: string): boolean { return process.argv.includes(`--${name}`); }
function argValue(name: string): string | undefined { const prefix = `--${name}=`; const hit = process.argv.find((arg) => arg.startsWith(prefix)); if (hit) return hit.slice(prefix.length); const idx = process.argv.indexOf(`--${name}`); return idx >= 0 ? process.argv[idx + 1] : undefined; }
function summarize(results: RetailerIngestResult[]): void {
  for (const result of results) {
    console.log(`\n[${result.retailerId}] ${result.listingUrls.join(" | ")}`); if (result.needsLiveSelector) console.log(`  note: ${result.needsLiveSelector}`);
    if (!result.items.length) { console.log("  (žádné letáky)"); continue; }
    for (const item of result.items) { console.log(`  ${item.action} ${item.internalLeafletKey || "(none)"} ${item.validFrom ?? "?"}–${item.validTo ?? "?"} pdf=${item.pdfUrl ? "yes" : "no"} pages=${item.pageCount ?? "?"}`); if (item.notes.length && (item.action === "failed" || item.action.startsWith("skipped"))) console.log(`    ${item.notes.slice(0, 4).join("; ")}`); }
  }
}
async function main(): Promise<void> {
  if (hasFlag("apply") && hasFlag("dry-run")) throw new Error("Zvolte jen jedno z --apply / --dry-run.");
  let mode: IngestMode = hasFlag("apply") ? "apply" : "dry-run"; const retailer = argValue("retailer"); const storeId = argValue("kaufland-store") ?? argValue("store-id"); const asOf = argValue("as-of") ?? todayYmdInPrague(); const includeFuture = hasFlag("include-future");
  const adapters = retailer ? [adapterById(retailer)].filter((item): item is NonNullable<typeof item> => item != null) : LEAFLET_RETAILERS;
  if (retailer && !adapters.length) throw new Error(`Neznámý retailer ${retailer}. Dostupné: ${LEAFLET_RETAILERS.map((item) => item.retailerId).join(", ")}`);
  const get = createFetchHttpGet(); const extras = storeId ? { storeId } : undefined; const asOfYmd = includeFuture ? undefined : asOf;
  if (mode === "apply" && (!getSupabaseServiceRoleKeyFromEnv() || !getSupabaseUrlFromEnv())) { console.error("APPLY blocked: missing Supabase service role; switching to dry-run."); mode = "dry-run"; process.exitCode = 2; }
  if (mode === "dry-run") { console.log(`leaflet ingest: dry-run as-of=${asOf}`); summarize(await ingestAllRetailers({ mode, get, extras, retailers: adapters, asOfYmd })); return; }
  console.log(`leaflet ingest: APPLY as-of=${asOf}`); const client = createServiceRoleClient();
  summarize(await ingestAllRetailers({ mode, get, extras, retailers: adapters, lookup: createSupabaseLeafletLookup(client), writer: createSupabaseLeafletWriter(client), coverRenderer: createPdftoppmCoverRenderer(), asOfYmd }));
}
main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
