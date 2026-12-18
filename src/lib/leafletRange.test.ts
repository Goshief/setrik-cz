import {describe,it,expect,vi} from "vitest";
import {firstPageWindow,readPdfRange} from "./leafletRange";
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

describe("linearized first page", () => {
  const size = 59010688;
  const header = (end: number) => new TextEncoder().encode(
    "%PDF-1.4\n11942 0 obj\n<</Linearized 1/L 59010688/O 11944/E " + end + "/N 47/T 58771730>>\nendobj"
  );
  it("groups first-page and index chunks on the 47-page Lidl layout", () => {
    expect(firstPageWindow(header(8353466), size)).toEqual({ prefix: 8388608, tail: 58720256 });
  });
  it("includes the full index even when it crosses a chunk boundary",()=>{
    const bytes=new TextEncoder().encode("%PDF-1.4 /Linearized 1/L 59010688/E 8353466/T 58719000");
    expect(firstPageWindow(bytes,size)?.tail).toBe(56623104);
  });
  it("keeps ordinary range delivery on untrusted or oversized hints", () => {
    expect(firstPageWindow(header(8353466), size + 1)).toBeNull();
    expect(firstPageWindow(header(99999999), size)).toBeNull();
    expect(firstPageWindow(header(100), size)).toBeNull();
    expect(firstPageWindow(new TextEncoder().encode("%PDF-1.7"), size)).toBeNull();
  });
});
