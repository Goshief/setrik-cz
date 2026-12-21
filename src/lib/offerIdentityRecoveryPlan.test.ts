import {describe,it,expect} from "vitest";
import {planIdentityRecovery} from "./offerIdentityRecoveryPlan";
describe("read-only identity recovery proposal",()=>{
 const base={id:"1",extracted_name:"Jogurt bílý 150 g",store_id:"lidl",brand:"Značka",pack_unit:"g",pack_unit_qty:150,pack_qty:1,price_total:19.90,source_type:"leaflet",review_status:"approved"};
 it("proposes derived fields only and never rewrites prices or human decisions",()=>{
 const result=planIdentityRecovery([base]);
 expect(result.proposedRows).toBe(1);expect(result.items[0]?.proposed).toMatchObject({normalized_name:"jogurt bily 150 g",brand_canonical:"značka",unit_base:"g",unit_base_qty:150});
 expect(result.items[0]?.proposed).not.toHaveProperty("review_status");
 expect(result.items[0]?.proposed).not.toHaveProperty("product_family_key");
 expect(result.items[0]?.proposed).not.toHaveProperty("price_total");
 expect(result.items[0]?.reasons).toContain("missing_ean");
 });
 it("isolates existing conflicts, missing pack and test rows",()=>{
 const result=planIdentityRecovery([{...base,normalized_name:"jiný název",unit_base:"ml"},{...base,id:"2",pack_unit_qty:null},{...base,id:"3",ingestion_source_type:"test"}]);
 expect(result.excludedTest).toBe(1);expect(result.conflictRows).toBe(1);
 expect(result.items[0]?.proposed).not.toHaveProperty("normalized_name_canonical");
 expect(result.items[0]?.proposed).not.toHaveProperty("unit_base_qty");
 expect(result.items[1]?.proposed).not.toHaveProperty("unit_base");
 });
});
