import type * as Pdf from "pdfjs-dist";

const chunkSize = 2 * 1024 * 1024;
const maxBytes = 75 * 1024 * 1024;

type Chunk = { bytes: Uint8Array; total: number; tag: string | null; full: boolean };
class PermanentFailure extends Error {}

export async function readPdfRange(url: string, start: number, end: number, signal: AbortSignal,
  version?: Pick<Chunk,"total"|"tag">, request: typeof fetch = fetch): Promise<Chunk> {
  const headers = new Headers({Range:"bytes="+start+"-"+(end-1)});
  if(version?.tag) headers.set("If-Range",version.tag);
  for(let attempt=0;;attempt++){
    signal.throwIfAborted();
    const controller=new AbortController();
    const abort=()=>controller.abort();
    signal.addEventListener("abort",abort,{once:true});
    const timer=setTimeout(abort,attempt===0?9000:18000);
    try {
      const r=await request(url,{headers,signal:controller.signal,cache:"no-store",redirect:"error"});
      const full=r.status===200;
      if((!full && r.status!==206) || !r.headers.get("content-type")?.toLowerCase().includes("application/pdf")){
        await r.body?.cancel();
        if([401,403,404,410,416,429].includes(r.status))throw new PermanentFailure("PDF unavailable "+r.status);
        throw new Error("Invalid PDF response");
      }
      const m=r.headers.get("content-range")?.match(/^bytes (\d+)-(\d+)\/(\d+)$/i);
      const total=full?Number(r.headers.get("content-length")):Number(m?.[3]);
      const etag=r.headers.get("etag");
      const tag=etag?.startsWith('"')?etag:null;
      if(total>maxBytes || (version?.tag && tag!==version.tag) || (version && total && total!==version.total)){
        await r.body?.cancel();
        throw new PermanentFailure("PDF size or version changed");
      }
      if(!full && (!m || !Number.isSafeInteger(total) || total<=start || Number(m[1])!==start || Number(m[2])!==Math.min(total,end)-1)){
        await r.body?.cancel();
        throw new Error("Mismatched PDF range");
      }
      const bytes=new Uint8Array(await r.arrayBuffer());
      const length=total||bytes.length;
      if(!bytes.length || length>maxBytes || (version && length!==version.total) ||
        bytes.length!==(full?length:Math.min(length,end)-start) ||
        ((full||!start) && !new TextDecoder().decode(bytes.subarray(0,1024)).includes("%PDF-")))
        throw new Error("Truncated or invalid PDF");
      return {bytes,total:length,tag,full};
    } catch(error) {
      if(signal.aborted || error instanceof PermanentFailure || attempt>=1)throw error;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort",abort);
    }
    await new Promise(resolve=>setTimeout(resolve,200));
  }
}

// Linearized PDFs declare the end of the first page in the first object.
// Only combine bounded, non-overlapping ranges on large documents.
export function firstPageWindow(bytes: Uint8Array, total: number) {
  if (total < 8 * chunkSize) return null;
  const header = new TextDecoder().decode(bytes.subarray(0, 1024)).split("endobj")[0];
  if (!/\/Linearized\s+1\b/.test(header) || Number(header.match(/\/L\s+(\d+)/)?.[1]) !== total) return null;
  const end = Number(header.match(/\/E\s+(\d+)/)?.[1]);
  if (!(end > chunkSize && end <= 4 * chunkSize)) return null;
  // Only request the index suffix when the header provides its offset.
  const index = Number(header.match(/\/T\s+(\d+)/)?.[1]);
  const last = Math.floor((total - 1) / chunkSize) * chunkSize;
  const tail = index >= last - 2 * chunkSize && index < total
    ? Math.floor(index / chunkSize) * chunkSize : last - 2 * chunkSize;
  return { prefix: Math.ceil(end / chunkSize) * chunkSize, tail };
}

// PDF.js normally opens a full HTTP transfer before probing range support.
// Start with the requested bytes instead. The caller owns the task lifetime.
export function openLeafletPdf(library:typeof Pdf | Promise<typeof Pdf>,url:string,request:typeof fetch=fetch){
  const controller=new AbortController();
  const {signal}=controller;
  let task:ReturnType<typeof Pdf.getDocument>|undefined;
  const destroy=async()=>{controller.abort();await task?.destroy();};
  const promise=(async()=>{
    const [first,pdfjs]=await Promise.all([
      readPdfRange(url,0,chunkSize,signal,undefined,request),library
    ]);
    signal.throwIfAborted();
    if(first.full || first.bytes.length===first.total){
      task=pdfjs.getDocument({data:first.bytes});
      return task.promise;
    }
    let full:Uint8Array|undefined;
    const window = firstPageWindow(first.bytes, first.total);
    const blocks = new Map<number, Promise<Chunk>>();
    function block(start: number, stop: number) {
      let pending = blocks.get(start);
      if (!pending) {
        pending = readPdfRange(url, start, stop, signal, first, request);
        blocks.set(start, pending);
      }
      return pending;
    }
    // Overlap first-page data with PDF.js worker startup and index reads.
    if (window) {
      void block(chunkSize, window.prefix).catch(() => blocks.delete(chunkSize));
      if(first.tag)void block(window.tail,first.total).catch(()=>blocks.delete(window.tail));
    }
    let fail!:(reason:unknown)=>void;
    const failure=new Promise<never>((_,reject)=>{fail=reject;});
    class Transport extends pdfjs.PDFDataRangeTransport {
      abort(){controller.abort();}
      requestDataRange(begin:number,end:number){
        void this.deliver(begin,end).catch(error=>{
          if(signal.aborted)return;
          fail(error);
          void destroy().catch(()=>undefined);
        });
      }
      async deliver(begin:number,end:number){
        const result=new Uint8Array(end-begin);
        for(let offset=begin;offset<end;offset+=chunkSize){
          const stop=Math.min(end,offset+chunkSize);
          if(!full){
            const prefix = window && offset >= chunkSize && stop <= window.prefix;
            const tail = window && offset >= window.tail;
            const start = prefix ? chunkSize : tail ? window.tail : offset;
            const part = prefix ? await block(start, window.prefix)
              : tail ? await block(start, first.total)
              : await readPdfRange(url,offset,stop,signal,first,request);
            if(part.full)full=part.bytes;
            else result.set(part.bytes.subarray(offset-start,stop-start),offset-begin);
          }
          if(full)result.set(full.subarray(offset,stop),offset-begin);
        }
        if(!signal.aborted)this.onDataRange(begin,result);
      }
    }
    const range=new Transport(first.total,first.bytes,true);
    task=pdfjs.getDocument({range,rangeChunkSize:chunkSize,disableAutoFetch:true,disableStream:true});
    return Promise.race([task.promise,failure]);
  })();
  return {promise,destroy};
}
