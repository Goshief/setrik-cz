import { describe, expect, it, vi } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
vi.mock("@/lib/supabaseAdmin", () => ({ getSupabaseAdmin: vi.fn() }));
import { projectVerifiedSeoOffer } from "@/lib/publicSeoCatalog";
const offer = { id:"1565", store_id:"lidl", extracted_name:"KANIA Tatarská omáčka Premium", normalized_name:"kania tatarska omacka premium", brand:"KANIA", pack_qty:1, pack_unit:"ml", pack_unit_qty:380, price_total:31.9, valid_from:"2026-12-21", valid_to:"2026-12-27", source_type:"leaflet", review_status:"ok", review_reason:null } as OfferRow;
describe("stable product offer price", () => {
  it("keeps the identical printed price on active, future and explicitly historical records",()=>{
    expect(projectVerifiedSeoOffer(offer,"2026-12-26")).toMatchObject({state:"active",price:31.9,validTo:"2026-12-27"});
    expect(projectVerifiedSeoOffer(offer,"2026-12-20")).toMatchObject({state:"future",price:31.9});
    expect(projectVerifiedSeoOffer(offer,"2026-12-28")).toMatchObject({state:"expired",price:31.9,validTo:"2026-12-27"});
  });
  it("does not expose QA-blocked, internal or untrusted source rows",()=>{
    for(const row of [{...offer,price_public_blocked:true},{...offer,review_status:"review"},{...offer,source_type:"test"},{...offer,extracted_name:"E2E internal"},{...offer,valid_to:"2026-12-20"}]){
      expect(projectVerifiedSeoOffer(row,"2026-12-26")).toBeNull();
    }
  });
});
