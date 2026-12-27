import {beforeEach,describe,expect,it,vi} from "vitest";
import {GET,POST} from "./route";
const m=vi.hoisted(()=>({guard:vi.fn(),db:vi.fn(),run:vi.fn()}));
vi.mock("@/lib/admin-guard",()=>({requireAdminApi:m.guard}));
vi.mock("@/lib/supabaseAdmin",()=>({getSupabaseAdmin:()=>({from:m.db})}));
vi.mock("@opennextjs/cloudflare",()=>({getCloudflareContext:()=>({env:{SEO_ALIAS_AI:{run:m.run}}})}));
vi.mock("@/lib/publicSeoSnapshot",()=>({loadPublicSeoSnapshot:async()=>[{kind:"family",path:"/nabidky/skupiny/tatarska-omacka",title:"Tatarská omáčka v akci",productIds:["a"]},{kind:"product",path:"/nabidky/produkty/kania-380ml",title:"KANIA 380 ml v akci",productIds:["a"]}]}));
const request=(body:unknown,origin="https://setrik.cz")=>new Request("https://setrik.cz/api/admin/seo-library",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(body)});
const candidate={kind:"family",slug:"tatarska-omacka"};
describe("SEO library authorization and preview",()=>{
 beforeEach(()=>{vi.clearAllMocks();m.guard.mockResolvedValue({ok:true,user:{id:"admin"}});});
 it("denies unauthenticated GET and POST",async()=>{m.guard.mockResolvedValue({ok:false,response:new Response(null,{status:401})});expect((await GET(new Request("https://setrik.cz/api/admin/seo-library"))).status).toBe(401);expect((await POST(request({...candidate,action:"generate",prompt:"tatarka"}))).status).toBe(401);expect(m.db).not.toHaveBeenCalled();expect(m.run).not.toHaveBeenCalled();});
 it("rejects cross-origin writes and unknown targets",async()=>{expect((await POST(request({...candidate,action:"save",aliases:["tatarka"]},"https://example.com"))).status).toBe(403);expect((await POST(request({...candidate,slug:"not-found",action:"save",aliases:["tatarka"]}))).status).toBe(404);expect(m.db).not.toHaveBeenCalled();});
 it("generates draft without any DB writes",async()=>{m.run.mockResolvedValue({response:{aliases:["Tatarka","tatarka","Tatarská omáčka"]}});const response=await POST(request({...candidate,action:"generate",prompt:"Navrhni aliasy"}));expect(response.status).toBe(200);expect((await response.json()).suggestions).toEqual(["Tatarka"]);expect(m.run).toHaveBeenCalledTimes(1);expect(m.db).not.toHaveBeenCalled();});
});
