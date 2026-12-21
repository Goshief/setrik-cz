import { describe, it, expect, vi } from "vitest";
import { requireAdminApi } from "@/lib/admin-guard";
import { GET } from "./route";
vi.mock("@/lib/admin-guard",()=>({requireAdminApi:vi.fn()}));
describe("photo intake authorization",()=>{
 it("returns guard denial unchanged",async()=>{
  const response=new Response("Denied",{status:401});
  vi.mocked(requireAdminApi).mockResolvedValue({ok:false,response:response as never,correlationId:"test"});
  expect(await GET(new Request("https://example.test/api/admin/images/intake"))).toBe(response);
 });
});
