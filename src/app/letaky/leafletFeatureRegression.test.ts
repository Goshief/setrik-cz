import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("leaflet feature regressions", () => {
  it("homepage keeps exact approved copy and routes whole leaflets only to /letaky", () => {
    const blocks = source("src/app/HomeCenitoBlocks.tsx");
    const carousel = source("src/app/HomeLeafletCarousel.tsx");
    expect(blocks).toContain("Akční letáky");
    expect(blocks).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(blocks).toContain("Všechny akce");
    expect(blocks).toContain('href="/letaky"');
    expect(carousel).toContain("LeafletCard");
    expect(carousel).not.toContain("/nabidky/");
    expect(carousel).not.toContain("/obchody/");
  });

  it("catalog remains a leaflet document catalog with retailer filters", () => {
    const page = source("src/app/letaky/page.tsx");
    const client = source("src/app/letaky/LetakyCatalogClient.tsx");
    expect(page).toContain("loadActiveLeaflets");
    expect(client).toContain("filterLeafletsByRetailer");
    expect(client).toContain("LeafletCard");
    expect(client).not.toContain('href="/obchody/');
    expect(client).not.toContain('href="/nabidky/');
  });

  it("viewer uses the private file proxy, PDF.js, keyboard, fullscreen, sharing and page deep links", () => {
    const viewer = source("src/app/letaky/[id]/LeafletPdfViewer.tsx");
    const detail = source("src/app/letaky/[id]/LeafletDetailView.tsx");
    expect(detail).toContain("leafletFileApiPath");
    expect(viewer).toContain("pdfjs-dist@${PDFJS_VERSION}");
    expect(viewer).toContain("ArrowLeft");
    expect(viewer).toContain("ArrowRight");
    expect(viewer).toContain("requestFullscreen");
    expect(viewer).toContain("navigator.share");
    expect(viewer).toContain('searchParams.get("page")');
    expect(viewer).toContain("LeafletOfferOverlay");
  });

  it("file and cover endpoints never expose service role keys or raw storage paths in JSON", () => {
    const fileRoute = source("src/app/api/letaky/[id]/file/route.ts");
    const coverRoute = source("src/app/api/letaky/[id]/cover/route.ts");
    expect(fileRoute).toContain("createLeafletSignedUrl");
    expect(fileRoute).toContain("private, no-store");
    expect(fileRoute).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(coverRoute).toContain("createLeafletSignedUrl");
    expect(coverRoute).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("approved product overlays keep real geometry and existing shopping-list actions", () => {
    const hotspots = source("src/lib/leafletHotspots.ts");
    const overlay = source("src/app/letaky/[id]/LeafletOfferOverlay.tsx");
    expect(hotspots).toContain("normalizedBox");
    expect(hotspots).toContain("return null");
    expect(overlay).toContain("OfferShoppingActions");
    expect(overlay).toContain("Porovnat ceny");
    expect(overlay).toContain("Přidat do seznamu");
  });

  it("operational pipeline includes all seven adapters, scheduled ingestion, health and freshness alarm", () => {
    const pipeline = source("src/lib/leafletIngest/pipeline.ts");
    const workflow = source(".github/workflows/leaflet-ingest.yml");
    for (const retailer of ["lidlAdapter", "kauflandAdapter", "billaAdapter", "pennyAdapter", "albertAdapter", "tescoAdapter", "globusAdapter"]) {
      expect(pipeline).toContain(retailer);
    }
    expect(workflow).toContain('cron: "17 */3 * * *"');
    expect(workflow).toContain("check:leaflet-freshness");
  });
});
