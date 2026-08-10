/**
 * Rychlá kontrola pravidel classifyImportProduct (bez DB).
 * Spusť: npx tsx scripts/verify-classify-import.ts
 */
import {
  classifyImportProduct,
  type ImportProduct,
} from "../src/lib/importClassify";

type Case = { name: string; product: ImportProduct; expectOk: boolean };

const cases: Case[] = [
  {
    name: "ok minimální",
    expectOk: true,
    product: {
      store_id: "lidl",
      source_type: "leaflet",
      currency: "CZK",
      extracted_name: "Mléko",
      price_total: 29.9,
    },
  },
  {
    name: "karanténa missing_store_id",
    expectOk: false,
    product: {
      source_type: "leaflet",
      currency: "CZK",
      extracted_name: "X",
      price_total: 1,
    },
  },
  {
    name: "karanténa invalid_date_range",
    expectOk: false,
    product: {
      store_id: "lidl",
      source_type: "leaflet",
      currency: "CZK",
      extracted_name: "X",
      price_total: 1,
      valid_from: "2025-12-01",
      valid_to: "2025-01-01",
    },
  },
];

let failed = 0;
for (const c of cases) {
  const r = classifyImportProduct(c.product);
  const ok = r.ok === c.expectOk;
  if (!ok) {
    console.error(`FAIL: ${c.name} — očekáno ok=${c.expectOk}, dostáno`, r);
    failed += 1;
  } else {
    console.log(`OK: ${c.name}`);
  }
}

if (failed > 0) {
  process.exit(1);
}
console.log("Všechny případy prošly.");
