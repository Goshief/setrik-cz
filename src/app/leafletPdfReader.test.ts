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
    expect(cover).not.toContain("<iframe");
    expect(home).toContain("href={leaflet.href}");
    expect(home).toContain("<LeafletCover");
    expect(home).toContain("href={leaflet.href} prefetch={false}");
    expect(read("src/app/letaky/page.tsx")).toContain("href={leaflet.href} prefetch={false}");
  });

  it("streams the official current PDF inline when the stored file is gone", () => {
    const policy = read("src/lib/leafletSourcePolicy.ts");
    const file = read("src/app/api/letaky/[id]/file/route.ts");
    const cover = read("src/app/api/letaky/[id]/cover/route.ts");
    const delivery = read("src/lib/leafletPdfDelivery.ts");
    expect(policy).toContain('"view.publitas.com"');
    expect(policy).toContain('"assets.leaflets.schwarz"');
    expect(policy).toContain('"imgproxy.leaflets.schwarz"');
    expect(policy).toContain('"letaky.albert.cz"');
    expect(file).toContain('allowedPdfSource(row.source_url)');
    expect(file).toContain('officialPdfResponse(source, request)');
    expect(file).toContain('directGlobusPdfResponse(source)');
    expect(delivery).toContain('"Content-Disposition": "inline; filename=\\"letak.pdf\\""');
    expect(file).toContain('today < row.valid_from || today > row.valid_to');
    expect(cover).toContain("allowedCoverSource(coverPath)");
    expect(cover).toContain('redirect: "manual"');
  });

  it("lets readers browse the PDF on the leaflet detail page", () => {
    const detail = read("src/app/letaky/[id]/page.tsx");
    expect(detail).toContain('src={`${viewerHref}#page=1&view=FitH`}');
    expect(detail).toContain("otevři leták samostatně");
  });
});
