import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

describe("leaflet PDF preview and reader", () => {
  it("keeps the homepage cover as page one and links to the full leaflet", () => {
    const cover = read("src/components/LeafletCover.tsx");
    const home = read("src/app/HomeCenitoBlocks.tsx");
    expect(cover).toContain("preparedLeafletCover(id)");
    expect(cover).not.toContain("leafletFileApiPath");
    expect(cover).toContain("leafletCoverApiPath(id)");
    expect(cover).not.toContain("<iframe");
    expect(home).toContain("href={leaflet.href}");
    expect(home).toContain("<LeafletCover");
    expect(home).toContain("href={leaflet.href} prefetch={false}");
    expect(read("src/app/letaky/page.tsx")).toContain("href={leaflet.href} prefetch={false}");
  });

  it("keeps the original PDF link and streams the PDF only for the built-in reader", () => {
    const policy = read("src/lib/leafletSourcePolicy.ts");
    const file = read("src/app/api/letaky/[id]/file/route.ts");
    const cover = read("src/app/api/letaky/[id]/cover/route.ts");
    expect(policy).toContain('"view.publitas.com"');
    expect(policy).toContain('"assets.leaflets.schwarz"');
    expect(policy).toContain('"imgproxy.leaflets.schwarz"');
    expect(policy).toContain('"letaky.albert.cz"');
    expect(file).toContain('allowedPdfSource(row.source_url)');
    expect(file).toContain("NextResponse.redirect(source.href");
    expect(file).toContain("createSignedUrl(row.storage_path, 300)");
    expect(file).toContain("officialPdfResponse(source, request)");
    expect(file).not.toContain("arrayBuffer(");
    expect(file).toContain("row.valid_from > row.valid_to || today > row.valid_to");
    expect(cover).toContain("allowedCoverSource(coverPath)");
    expect(cover).toContain('redirect: "manual"');
  });

  it("lets readers browse the PDF on the leaflet detail page", () => {
    const detail = read("src/app/letaky/[id]/page.tsx");
    expect(detail).toContain("<LeafletReader");
    const reader = read("src/components/LeafletReader.tsx");
    expect(reader).toContain('disableAutoFetch: true');
    expect(reader).toContain("pdf.getPage(pageNumber)");
    expect(reader).toContain("<LeafletCover");
    expect(reader).toContain("Otevřít leták samostatně");
  });
});
