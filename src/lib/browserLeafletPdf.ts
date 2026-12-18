import { openLeafletPdf } from "./leafletRange";
let library: Promise<typeof import("pdfjs-dist")> | undefined;

function rawLibrary() {
  library ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    return pdfjs;
  }).catch((error) => {
    library = undefined;
    throw error;
  });
  return library;
}

// Start the range request without waiting for the PDF.js bundle.
export function startLeafletReader(url:string){
  return openLeafletPdf(rawLibrary(),url);
}

export async function loadLeafletPdfLibrary(){
  const pdfjs=await rawLibrary();
  return {getDocument(options:{url:string;disableAutoFetch?:boolean;disableStream?:boolean;rangeChunkSize?:number}){
    if(/^\/api\/letaky\/[a-f0-9-]+\/file\?reader=1$/i.test(options.url))return openLeafletPdf(pdfjs,options.url);
    return pdfjs.getDocument(options);
  }};
}

export async function prepareLeafletCover(pdf: File | string): Promise<Blob> {
  const pdfjs = await rawLibrary();
  const task = pdfjs.getDocument(typeof pdf === "string"
    ? { url: pdf, disableAutoFetch: true, disableStream: true }
    : { data: await pdf.arrayBuffer() });
  try {
    const document = await task.promise;
    const page = await document.getPage(1);
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 800 / Math.max(size.width, size.height) });
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((image) => image ? resolve(image) : reject(new Error("leaflet_cover_render_failed")), "image/jpeg", .82);
    });
  } finally {
    await task.destroy();
  }
}
