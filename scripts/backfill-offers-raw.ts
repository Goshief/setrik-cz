/**
 * Backfill odvozených sloupců v public.offers_raw (UPDATE existujících řádků).
 *
 * Spusť: npm run backfill:offers-raw
 *
 * Používá stejnou logiku jako import (`computeOffersRawDerivedFields`).
 * Vyžaduje .env.local s NEXT_PUBLIC_SUPABASE_* a právo UPDATE na offers_raw
 * (často service role nebo dočasné vypnutí RLS).
 *
 * Volitelně: --dry-run (jen report bez UPDATE)
 */
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { config } from "dotenv";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../.env.local") });

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { computeOffersRawDerivedFields } from "../src/lib/computeOffersRawDerivedFields";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "../src/lib/supabaseEnv";

const PAGE_SIZE = 500;

const DERIVED_COLUMNS = [
  "normalized_name",
  "normalized_name_canonical",
  "brand_canonical",
  "category_canonical",
  "review_status",
  "review_reason",
  "unit_base",
  "unit_base_qty",
  "unit_price_value",
  "unit_price_unit",
  "is_multipack",
  "multipack_count",
  "multipack_item_qty",
  "multipack_item_unit",
  "multipack_total_base_qty",
  "duplicate_candidate_key",
  "comparable_group_key",
  "subcategory",
  "subcategory_canonical",
  "brand_type",
  "product_family_key",
  "promo_type",
  "pipeline_version",
  "pipeline_note",
] as const;

function getSupabase() {
  const url = getSupabaseUrlFromEnv();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    getSupabaseAnonOrPublishableKeyFromEnv();
  if (!url || !key) {
    throw new Error(
      "Chybí NEXT_PUBLIC_SUPABASE_URL a klíč (pro backfill doporučujeme SUPABASE_SERVICE_ROLE_KEY v .env.local).",
    );
  }
  return createClient(url, key);
}

async function countRowsWithNull(
  supabase: SupabaseClient,
  column: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("offers_raw")
    .select("*", { count: "exact", head: true })
    .is(column, null);
  if (error) throw new Error(`${column} null count: ${error.message}`);
  return count ?? 0;
}

async function totalRows(supabase: SupabaseClient): Promise<number> {
  const { count, error } = await supabase
    .from("offers_raw")
    .select("*", { count: "exact", head: true });
  if (error) throw new Error(`total: ${error.message}`);
  return count ?? 0;
}

async function printReport(supabase: SupabaseClient, total: number) {
  console.log("\n=== Report po backfillu (pro každé pole) ===\n");
  console.log(
    `${"Pole".padEnd(30)} ${"NULL".padStart(7)} ${"vyplněno".padStart(10)}`,
  );
  console.log(
    `${" ".padEnd(30)} ${"(zůstalo)".padStart(7)} ${"(doplněno)".padStart(10)}`,
  );
  console.log("-".repeat(52));

  for (const col of DERIVED_COLUMNS) {
    const nulls = await countRowsWithNull(supabase, col);
    const filled = Math.max(0, total - nulls);
    console.log(
      `${col.padEnd(30)} ${String(nulls).padStart(7)} ${String(filled).padStart(10)}`,
    );
  }
  console.log("-".repeat(52));
  console.log(
    `${"CELKEM řádků".padEnd(30)} ${"".padStart(7)} ${String(total).padStart(10)}`,
  );
  console.log("");
}

/** Požadovaný stručný kontrolní výpis (vyplněno = IS NOT NULL). */
const KONTROLNI_POLE = [
  "normalized_name",
  "unit_base",
  "subcategory",
  "brand_type",
  "promo_type",
  "pipeline_version",
] as const;

async function printKontrolniReport(supabase: SupabaseClient, total: number) {
  console.log("=== Kontrolní report (vyžadované metriky) ===\n");
  if (total === 0) {
    console.log("Žádné řádky v offers_raw.\n");
    return;
  }

  for (const col of KONTROLNI_POLE) {
    const nulls = await countRowsWithNull(supabase, col);
    const filled = Math.max(0, total - nulls);
    console.log(
      `${col}: ${filled} řádků vyplněno, ${nulls} řádků NULL (z ${total} celkem)`,
    );
  }
  console.log("");
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const supabase = getSupabase();

  const total = await totalRows(supabase);
  console.log(`offers_raw: ${total} řádků celkem.`);

  if (total === 0) {
    await printReport(supabase, 0);
    return;
  }

  let from = 0;
  let updated = 0;
  let errors = 0;

  while (from < total) {
    const { data: rows, error: qErr } = await supabase
      .from("offers_raw")
      .select(
        "id, extracted_name, store_id, brand, pack_qty, pack_unit, pack_unit_qty, price_total, price_after_sale, has_loyalty_card_price",
      )
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (qErr) {
      throw new Error(`select: ${qErr.message}`);
    }
    if (!rows?.length) break;

    for (const row of rows) {
      const rec = row as Record<string, unknown>;
      const derived = computeOffersRawDerivedFields(rec);

      if (dryRun) {
        updated += 1;
        continue;
      }

      const { error: uErr } = await supabase
        .from("offers_raw")
        .update(derived)
        .eq("id", rec.id);

      if (uErr) {
        console.error(`id=${rec.id}: ${uErr.message}`);
        errors += 1;
      } else {
        updated += 1;
      }
    }

    from += PAGE_SIZE;
    process.stdout.write(`\rZpracováno: ${Math.min(from, total)} / ${total}`);
  }

  console.log("\n");
  if (dryRun) {
    console.log(
      `Dry-run: žádný UPDATE (jen kontrola čtení ${updated} řádků). Report níže = stav DB před změnou.`,
    );
  } else {
    console.log(`Hotovo: ${updated} aktualizací, chyb: ${errors}.`);
  }

  await printReport(supabase, total);
  await printKontrolniReport(supabase, total);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
