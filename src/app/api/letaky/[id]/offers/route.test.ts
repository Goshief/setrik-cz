import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const fixture=vi.hoisted(()=>({
  positions:[] as Record<string,unknown>[],
  offers:[] as Record<string,unknown>[],
  filters:[] as string[],
}));
vi.mock("@/lib/supabaseAdmin",()=>({getSupabaseAdmin:()=>({
  from(table:string){
    let rows=table==="leaflet_item_candidates"?fixture.positions:fixture.offers;
    const q={
      select:()=>q, eq:(k:string,v:unknown)=>{rows=rows.filter(r=>r[k]===v);return q;},
      not:()=>q, order:()=>q, limit:(n:number)=>{rows=rows.slice(0,n);return q;},
      or:(filter:string)=>{fixture.filters.push(filter);rows=rows.filter(r=>r.is_active_today||r.is_future);return q;},
      in:(k:string,ids:unknown[])=>{rows=rows.filter(r=>ids.includes(String(r[k])));return q;},
      then:(resolve:(value:unknown)=>void)=>resolve({data:rows,error:null}),
    };return q;
  }
})}));
vi.mock("@/lib/publicLeafletAccess",()=>({publicLeafletAccess:async()=>null}));
vi.mock("@/lib/catalogEvidence",()=>({readEvidence:async()=>[],toPin:()=>null}));
vi.mock("@/lib/reviewedLeafletPage",()=>({reviewedPage:()=>[]}));
vi.mock("@/lib/offerImageTrust",()=>({resolveOfferImageDecision:()=>null}));

const doc="28feed81-1d11-41ee-b1b5-ea3778a558c7";
const box={x:10,y:20,width:30,height:40};
const position=(id:string,raw:string,page:number)=>({id,leaflet_id:doc,status:"approved",approved_offer_id:raw,page_no:page,product_name:"Eidam",source_bbox:box});
const offer=(id:string,from:string,to:string,active:boolean,future:boolean)=>({id,store_id:"lidl",source_type:"leaflet",review_status:"approved",extracted_name:"Eidam",brand:"Pilos",pack_qty:1,pack_unit:"g",pack_unit_qty:100,price_total:19.9,valid_from:from,valid_to:to,is_active_today:active,is_future:future});
afterEach(()=>vi.useRealTimers());
describe("quarantine preview and default page",()=>{
  it("defaults to page 1 and keeps quarantine hidden without preview",async()=>{
    fixture.positions=[{...position("q","",1),status:"quarantine",approved_offer_id:null}];
    fixture.offers=[];
    const base="https://setrik.cz/api/letaky/"+doc+"/offers";
    const normal=await GET(new Request(base),{params:Promise.resolve({id:doc})});
    expect(normal.status).toBe(200);
    expect(await normal.json()).toEqual([]);
    const preview=await GET(new Request(base+"?include_quarantine=preview"),{params:Promise.resolve({id:doc})});
    expect(preview.status).toBe(200);
    const rows=await preview.json();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({id:"quarantine-q",page:1,box:[10,20,40,60],reviewStatus:"quarantine",hint:true});
    expect(rows[0].price).toBe(0);
  });
  it("rejects invalid explicit pages",async()=>{
    const result=await GET(new Request("https://setrik.cz/api/letaky/"+doc+"/offers?page=0"),{params:Promise.resolve({id:doc})});
    expect(result.status).toBe(400);
  });
});

describe("leaflet offers: actual and upcoming",()=>{
  it("returns upcoming approved positions on every page, preserves validity, excludes expired and blocked offers",async()=>{
    vi.useFakeTimers();vi.setSystemTime(new Date("2026-12-26T12:00:00Z"));
    fixture.positions=[{...position("a","1",1),minimum_quantity:3,promo_condition:"2+1 zdarma" },position("b","1",2),position("c","2",3),position("d","3",4),position("e","4",5),position("f","5",6),{...position("g","6",7),status:"quarantine"}];
    fixture.offers=[offer("1","2026-12-28","2027-01-03",false,true),offer("2","2026-12-21","2026-12-27",true,false),
      offer("3","2026-12-01","2026-12-25",false,false),{...offer("4","2026-12-28","2027-01-03",false,true),price_public_blocked:true},
      {...offer("5","2026-12-28","2027-01-03",false,true),store_id:"test-store-hidden"},offer("6","2026-12-28","2027-01-03",false,true)];
    fixture.filters=[];
    const result=await GET(new Request("https://setrik.cz/api/letaky/"+doc+"/offers?page=all"),{params:Promise.resolve({id:doc})});
    expect(result.status).toBe(200);
    const rows=await result.json();
    expect(rows.map((r:{id:string;page:number})=>[r.id,r.page])).toEqual([["1",1],["1",2],["2",3]]);
    expect(rows[0].note).toContain("Platí od 28. 12. 2026");
    expect(rows[0].note).toContain("2+1 zdarma");
    expect(rows[0].until).toBe("2027-01-03");
    expect(rows[2].note).toBeUndefined();
    expect(fixture.filters).toContain("is_active_today.eq.true,is_future.eq.true");
  });
});