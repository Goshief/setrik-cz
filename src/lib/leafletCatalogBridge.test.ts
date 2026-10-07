import { describe, expect, it } from "vitest";
import { parseCatalogBridge, readCatalogBridge } from "@/lib/leafletCatalogBridge";
import { allowedPdfSource, allowedViewerSource, MAX_LEAFLET_PDF_BYTES } from "@/lib/leafletSourcePolicy";
const key="catalog:billa:1234567890abcdef12345678";
const leaflet={retailerId:"billa",internalLeafletKey:key,filename:"BILLA akční leták 07.10.2026–13.10.2026.pdf",sourceUrl:"https://view.publitas.com/64069/2700042/pdfs/test.pdf",validFrom:"2026-10-07",validTo:"2026-10-13",kind:"pdf"};
const payload=(row=leaflet)=>({ok:true,retailer:row.retailerId,leaflets:[row]});
describe("leaflet catalog bridge",()=>{
  it("accepts active official metadata and derives its own storage path",()=>{
    const drafts=parseCatalogBridge("billa",payload(),"2026-10-07");
    expect(drafts).toHaveLength(1);
    expect(drafts[0].storagePath).toBe("billa/remote-catalog-1234567890abcdef12345678.pdf");
  });
  it("rejects expired, future, mismatched, untrusted and malformed metadata",()=>{
    expect(parseCatalogBridge("billa",payload(),"2026-10-14")).toHaveLength(0);
    expect(parseCatalogBridge("billa",payload(),"2026-10-06")).toHaveLength(0);
    expect(parseCatalogBridge("tesco",payload(),"2026-10-07")).toHaveLength(0);
    expect(parseCatalogBridge("billa",payload({...leaflet,sourceUrl:"https://evil.example/a.pdf"}),"2026-10-07")).toHaveLength(0);
    expect(parseCatalogBridge("billa",payload({...leaflet,validFrom:"2026-02-31"}),"2026-10-07")).toHaveLength(0);
  });
  it("supports the official Penny viewer and exact Globus/Rossmann PDF routes",()=>{
    const penny={...leaflet,retailerId:"penny",internalLeafletKey:"catalog:penny:1234567890abcdef12345678",filename:"PENNY akční leták.html",kind:"viewer",sourceUrl:"https://files.rewe.co.at/PennyIntLeaflet/CZ/07_10_2026_tl2/"};
    expect(parseCatalogBridge("penny",payload(penny),"2026-10-07")[0]?.storagePath).toBe("penny/remote-catalog-1234567890abcdef12345678.html");
    expect(allowedViewerSource("https://files.rewe.co.at/other/")).toBe(null);
    expect(allowedPdfSource("https://gapi.globus.cz/OnlineAsset/3/asset?assetID=e06b9817-3ce1-49dc-9541-0455cb28b5f2")?.hostname).toBe("gapi.globus.cz");
    expect(allowedPdfSource("https://www.rossmann.cz/obsah/-a105951--pdf-XvghldvM/akcni-letak-ra41-2026-2")?.hostname).toBe("www.rossmann.cz");
    expect(allowedPdfSource("https://gapi.globus.cz/other")).toBe(null);
    expect(allowedPdfSource("https://user:pass@view.publitas.com/a.pdf")).toBe(null);
    expect(MAX_LEAFLET_PDF_BYTES>54328543).toBe(true);
  });
  it("fetches only the fixed catalog service and validates its response",async()=>{
    let requested="";
    let options:RequestInit|undefined;
    const drafts=await readCatalogBridge("billa","2026-10-07",(async(url,init)=>{requested=String(url);options=init;return Response.json(payload());}) as typeof fetch);
    expect(requested).toBe("https://leaflet-review-app.vercel.app/api/leaflet-catalog?retailer=billa");
    expect(drafts).toHaveLength(1);
    expect(options?.redirect).toBe("manual");
    expect(options?.cache).toBe("no-store");
  });
  it("rejects redirects instead of following them",async()=>{
    let calls=0;
    const drafts=await readCatalogBridge("billa","2026-10-07",(async()=>{calls++;return new Response(null,{status:302,headers:{location:"https://evil.example/"}});}) as typeof fetch);
    expect(drafts).toEqual([]);
    expect(calls).toBe(1);
  });
});
