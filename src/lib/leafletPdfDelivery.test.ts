import { afterEach, describe, expect, it, vi } from "vitest";
import { directGlobusPdfResponse, officialPdfResponse } from "@/lib/leafletPdfDelivery";
afterEach(() => vi.useRealTimers());
const source = new URL("https://view.publitas.com/example/leaflet.pdf");
describe("large leaflet PDF delivery", () => {
  it("uses native streaming for a trusted uncompressed PDF with a bounded size", async () => {
    const upstream = new Response("%PDF-1.7\n%%EOF",{headers:{"content-type":"application/pdf","content-length":"14"}});
    const body = upstream.body;
    const delivered = await officialPdfResponse(source,new Request("https://setrik.cz/file"),async()=>upstream);
    expect(delivered!.body).toBe(body);
    expect(await delivered!.text()).toContain("%%EOF");
  });
  it("redirects only a validated official Globus PDF to its inline browser source", () => {
    const origin = new URL("https://gapi.globus.cz/OnlineAsset/3/asset?assetID=e06b9817-3ce1-49dc-9541-0455cb28b5f2");
    const direct = directGlobusPdfResponse(origin)!;
    expect(direct.status).toBe(302);
    expect(direct.headers.get("location")).toBe(origin.href);
    expect(direct.headers.get("cache-control")).toBe("no-store");
    expect(directGlobusPdfResponse(source)).toBeNull();
    expect(directGlobusPdfResponse(new URL("https://gapi.globus.cz/unknown"))).toBeNull();
    expect(directGlobusPdfResponse(new URL("https://evil.example/a.pdf"))).toBeNull();
  });
  it("keeps a slow body alive after upstream headers arrive", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | null | undefined;
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const response = await officialPdfResponse(source, new Request("https://setrik.cz/api/letaky/id/file"), async (_url, init) => {
      signal = init?.signal;
      return new Response(new ReadableStream({ start(c) { stream = c; } }), { headers: { "content-type": "application/pdf" } });
    });
    await vi.advanceTimersByTimeAsync(60000);
    expect(signal?.aborted).toBe(false);
    stream.enqueue(new TextEncoder().encode("%PDF-1.7\ncomplete\n%%EOF")); stream.close();
    expect(await response!.text()).toContain("%%EOF");
  });
  it("preserves byte ranges and forwards only a valid single range", async () => {
    let headers: Headers | undefined;
    const response = await officialPdfResponse(source, new Request("https://setrik.cz/file", { headers: { range: "bytes=0-4" } }), async (_url, init) => {
      headers = new Headers(init?.headers);
      return new Response("%PDF-", { status: 206, headers: { "content-type": "application/pdf", "content-range": "bytes 0-4/100", "content-length": "5" } });
    });
    expect(headers?.get("range")).toBe("bytes=0-4");
    expect(response?.status).toBe(206); expect(response?.headers.get("content-range")).toBe("bytes 0-4/100");
    expect(await response?.text()).toBe("%PDF-");
  });
  it("does not forward compressed upstream lengths", async () => {
    const response = await officialPdfResponse(source, new Request("https://setrik.cz/file"), async () => new Response("%PDF-plain", { headers: { "content-type": "application/pdf", "content-encoding": "gzip", "content-length": "5" } }));
    expect(response?.headers.has("content-length")).toBe(false); expect(await response?.text()).toBe("%PDF-plain");
  });
  it("rejects HTML error pages", async () => {
    expect(await officialPdfResponse(source, new Request("https://setrik.cz/file"), async () => new Response("error", { headers: { "content-type": "text/html" } }))).toBeNull();
  });
});
