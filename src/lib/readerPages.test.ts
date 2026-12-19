import {it,expect,vi} from "vitest";
import {readerPages} from "./readerPages";
const mocks=vi.hoisted(()=>({download:vi.fn(),createSignedUrls:vi.fn()}));
vi.mock("./supabaseAdmin",()=>({getSupabaseAdmin:()=>({storage:{from:()=>mocks}})}));
const id="46173583-a52c-46b1-9c40-21315df2537a";
it("ignores expired releases before signing",async()=>{
  expect(await readerPages(id,"2001-01-01",2)).toEqual([]);
  expect(mocks.download).not.toHaveBeenCalled();
});
it("requires complete metadata and signed pages from the same edition",async()=>{
  const sizes=[[600,1000],[600,1000]];
  mocks.download.mockResolvedValue({data:new Blob([JSON.stringify({sizes})])});
  expect(await readerPages(id,"2099-12-20",3)).toEqual([]);
  mocks.createSignedUrls.mockResolvedValueOnce({data:[]});
  expect(await readerPages(id,"2099-12-20",2)).toEqual([]);
  mocks.createSignedUrls.mockImplementation((paths:string[])=>({data:paths.map(path=>({path,signedUrl:"https://example.test/"+path}))}));
  const pages=await readerPages(id,"2099-12-20",2);
  expect(pages).toHaveLength(2);
  expect(pages[1].src).toContain(id+"/2.webp");
  expect(await readerPages(id,"2099-12-20",2)).toEqual(pages);
  expect(mocks.createSignedUrls).toHaveBeenCalledTimes(2);
});
