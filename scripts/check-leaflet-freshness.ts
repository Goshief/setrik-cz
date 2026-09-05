import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../.env.local") }); config({ path: resolve(__dirname, "../.env") });
import { loadLeafletHealth } from "../src/lib/leafletHealth";

const report = await loadLeafletHealth();
console.log(JSON.stringify(report, null, 2));
if (report.activeTotal === 0) {
  console.error("LEAFLET_FRESHNESS_ALARM: no current leaflet_documents are publishable today");
  process.exit(3);
}
const staleCore = report.retailers.filter((row) => ["lidl", "kaufland", "billa", "penny"].includes(row.retailerId) && row.status !== "ok");
if (staleCore.length >= 3) {
  console.error(`LEAFLET_FRESHNESS_ALARM: ${staleCore.length} core retailers are stale/missing: ${staleCore.map((row) => row.retailerId).join(",")}`);
  process.exit(4);
}
