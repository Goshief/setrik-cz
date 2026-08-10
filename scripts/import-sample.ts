/**
 * Ukázkový import z příkazové řádky (bez běžícího Next serveru).
 * Spusť: npm run import:sample
 *
 * Vyžaduje .env.local s NEXT_PUBLIC_SUPABASE_* (stejně jako aplikace).
 */
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { config } from "dotenv";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../.env.local") });

import { runImportBatch } from "../src/lib/importOffers";

async function main() {
  const result = await runImportBatch(
    [
      {
        store_id: "demo-store",
        source_type: "leaflet",
        currency: "CZK",
        extracted_name: "Platná nabídka",
        price_total: 49.9,
        valid_from: "2026-01-01",
        valid_to: "2026-12-31",
      },
      {
        store_id: "demo-store",
        currency: "CZK",
        extracted_name: "Chybí source_type → karanténa",
        price_total: 29.9,
      },
      {
        store_id: "demo-store",
        source_type: "leaflet",
        currency: "CZK",
        extracted_name: "Záporná cena",
        price_total: -1,
      },
    ],
    { source: "import-sample.ts", meta: { script: true } },
  );

  console.log("Hotovo:", result);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
