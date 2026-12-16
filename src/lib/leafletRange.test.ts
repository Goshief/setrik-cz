import {describe,it,expect,vi} from "vitest";
import {readPdfRange} from "./leafletRange";
const url="https://example.test/reader";
const signal=new AbortController().signal;
function part(body="%PDF-",range="bytes 0-4/10"){
  return new Response(body,{status:206,headers:{"Content-Type":"application/pdf","Content-Range":range,etag:'"v1"'}});
}
describe("leaflet byte transport",()=>{
  it("retries a truncated block without reopening the document",async()=>{
    const send=vi.fn().mockResolvedValueOnce(part("%P")).mockResolvedValueOnce(part());
    const result=await readPdfRange(url,0,5,signal,undefined,send);
    expect(result.total).toBe(10);
    expect(send.mock.calls.map(c=>c[1].headers.get("Range"))).toEqual(["bytes=0-4","bytes=0-4"]);
  });
  it("refuses a block belonging to a different edition",async()=>{
    const send=vi.fn(async()=>part());
    await expect(readPdfRange(url,0,5,signal,{total:10,tag:'"v0"'},send)).rejects.toThrow("version");
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("rejects the wrong offset and a login page",async()=>{
    await expect(readPdfRange(url,5,10,signal,undefined,async()=>part())).rejects.toThrow("range");
    await expect(readPdfRange(url,0,5,signal,undefined,async()=>new Response("login",{status:401}))).rejects.toThrow("401");
  });
  it("allows an origin that returns the complete document",async()=>{
    const r=await readPdfRange(url,0,5,signal,undefined,async()=>new Response("%PDF-example",{headers:{"content-type":"application/pdf"}}));
    expect(r.full).toBe(true);
    expect(r.total).toBe(12);
  });
  it("does not fetch after navigation away",async()=>{
    const send=vi.fn();
    await expect(readPdfRange(url,0,5,AbortSignal.abort(),undefined,send)).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });
});