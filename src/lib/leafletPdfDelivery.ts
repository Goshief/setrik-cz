import { allowedPdfSource, MAX_LEAFLET_PDF_BYTES } from "@/lib/leafletSourcePolicy";

/** The verified inline Globus PDF works in browsers, but server fetches time out. */
export function directGlobusPdfResponse(source: URL): Response | null {
  const allowed = allowedPdfSource(source.href);
  return allowed?.hostname === "gapi.globus.cz"
    ? new Response(null, {status:302,headers:{Location:allowed.href,"Cache-Control":"no-store"}})
    : null;
}

/** Header timeout must not abort an already-streaming large leaflet. */
export async function officialPdfResponse(source: URL, request: Request, fetchImpl: typeof fetch = fetch): Promise<Response | null> {
  const range = request.headers.get("range");
  const headers = new Headers({ Accept: "application/pdf", "User-Agent": "SetrikLeafletReader/1.0" });
  if (range && /^bytes=\d*-\d*$/.test(range)) headers.set("Range", range);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  try {
    const upstream = await fetchImpl(source, { headers, signal: controller.signal });
    clearTimeout(timer);
    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel();
      console.warn(`[letaky] PDF ${source.hostname} returned HTTP ${upstream.status}`);
      return null;
    }
    const length = Number(upstream.headers.get("content-length"));
    const type = upstream.headers.get("content-type") ?? "";
    if ((Number.isFinite(length) && length > MAX_LEAFLET_PDF_BYTES) || (type && !/application\/pdf|application\/octet-stream/i.test(type))) {
      await upstream.body.cancel();
      console.warn(`[letaky] PDF ${source.hostname} rejected type or size`);
      return null;
    }
    const outgoing = new Headers({
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=\"letak.pdf\"",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["content-range", "accept-ranges"]) {
      const value = upstream.headers.get(name);
      if (value) outgoing.set(name, value);
    }
    // fetch can decompress upstream bodies; copying compressed Content-Length
    // would make browsers treat a valid PDF as a truncated response.
    if (!upstream.headers.has("content-encoding") && upstream.headers.has("content-length")) outgoing.set("Content-Length", upstream.headers.get("content-length")!);
    // Trusted, uncompressed PDFs with a validated size can use native streaming.
    // Reading every chunk in JavaScript consumes Worker CPU for tens of MB.
    if (!upstream.headers.has("content-encoding") && length > 0 && length <= MAX_LEAFLET_PDF_BYTES) {
      return new Response(upstream.body, {status:upstream.status,headers:outgoing});
    }
    const reader = upstream.body.getReader();
    let transferred = 0;
    const body = new ReadableStream<Uint8Array>({
      async pull(target) {
        try {
          const { done, value } = await reader.read();
          if (done) { target.close(); return; }
          transferred += value.byteLength;
          if (transferred > MAX_LEAFLET_PDF_BYTES) { await reader.cancel(); target.error(new Error("leaflet_source_too_large")); return; }
          target.enqueue(value);
        } catch (error) { target.error(error); }
      },
      async cancel(reason) { await reader.cancel(reason); },
    });
    return new Response(body, { status: upstream.status, headers: outgoing });
  } catch (error) {
    console.warn(`[letaky] PDF ${source.hostname} unavailable: ${error instanceof Error ? error.name : "unknown"}`);
    return null;
  } finally { clearTimeout(timer); }
}
