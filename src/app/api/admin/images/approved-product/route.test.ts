import { afterEach, describe, expect, it, vi } from "vitest";
import { requireAdminApi } from "@/lib/admin-guard";
import { GET, POST } from "./route";
vi.mock("@/lib/admin-guard",()=>({requireAdminApi:vi.fn()}));
const ean="4006381333931",productId="12345678-1234-1234-1234-123456789abc",key="exact-4006381333931.webp";
const endpoint="https://example.test/api/admin/images/approved-product";
const request=(body:Record<string,unknown>)=>new Request(endpoint,{method:"POST",body:JSON.stringify(body)});
const input={productId,ean,storageKey:key,sourceUrl:"https://manufacturer.example/product",sourceKind:"manufacturer_permission",license:"public permission ref 123",rightsConfirmed:true,exactProductConfirmed:true,notLeafletCrop:true};
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
describe("approved product photo workflow",()=>{
 it("denies unauthenticated requests before reading data",async()=>{
   const denial=new Response("denied",{status:401});
   vi.mocked(requireAdminApi).mockResolvedValue({ok:false,response:denial as never,correlationId:"test"});
   expect(await POST(request(input))).toBe(denial);
 });
 it("approves an existing own WebP and reuses it by verified EAN in a second request",async()=>{
   vi.stubEnv("SETRIK_APPROVED_PHOTO_REUSE","1");
   let stored:Record<string,unknown>|null=null;
   const publicUrl=(name:string)=>"https://storage.example/storage/v1/object/public/product-types/"+name;
   const db={
     from(table:string){
       const result=()=>table==="products"?[{id:productId,name:"Example product"}]:stored?[stored]:[];
       const query={
         select:()=>query,eq:()=>query,limit:()=>query,
         then:(resolve:(value:unknown)=>unknown)=>resolve({data:result(),error:null}),
         upsert:(value:Record<string,unknown>)=>{stored=value;return query;},
         single:async()=>({data:{id:"photo-id"},error:null})
       };
       return query;
     },
     storage:{from:()=>({getPublicUrl:(name:string)=>({data:{publicUrl:publicUrl(name)}}),list:async()=>({data:[{name:key}],error:null})})}
   };
   vi.mocked(requireAdminApi).mockResolvedValue({ok:true,supabase:db,user:{id:"admin"},correlationId:"test"} as never);
   expect((await POST(request({...input,rightsConfirmed:false}))).status).toBe(400);
   expect(stored).toBeNull();
   expect((await POST(request(input))).status).toBe(200);
   const reuse=await GET(new Request(endpoint+"?ean="+ean));
   expect(await reuse.json()).toMatchObject({ean,photo:{key,url:publicUrl(key)}});
   expect(stored).toMatchObject({review_status:"approved",image_role:"exact",metadata:{approved_ean:ean,approved_by:"admin",rights_confirmed:true}});
 });
});
