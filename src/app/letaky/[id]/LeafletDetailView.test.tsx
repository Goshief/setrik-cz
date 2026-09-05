import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { LeafletDetailView } from "./LeafletDetailView";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));

const id = "11111111-1111-4111-8111-111111111111";
const leaflet = {
  id,
  retailerId: "billa",
  retailerName: "Billa",
  title: "Velký leták",
  validFrom: "2026-09-02",
  validTo: "2026-09-08",
  validLabel: "2. 9. 2026–8. 9. 2026",
  pageCount: 40,
  coverHref: `/api/letaky/${id}/cover`,
  href: `/letaky/${id}`,
  sourceUrl: "https://www.billa.cz/akcni-letaky",
  mimeKind: "pdf",
  hasStoredDocument: true,
  isNew: true,
  expiryLabel: "Končí za 3 dny",
} as ActiveLeaflet;

describe("LeafletDetailView", () => {
  it("renders one real leaflet detail and prepares the in-site viewer shell", () => {
    const html = renderToStaticMarkup(createElement(LeafletDetailView, { leaflet }));

    expect(html).toContain('data-testid="leaflet-detail-page"');
    expect(html).toContain(`data-leaflet-id="${id}"`);
    expect(html).toContain("Billa");
    expect(html).toContain("Velký leták");
    expect(html).toContain("Platí 2. 9. 2026–8. 9. 2026");
    expect(html).toContain("40 stran");
    expect(html).toContain("Nový");
    expect(html).toContain("Končí za 3 dny");
    expect(html).toContain('data-leaflet-viewer-shell="true"');
    expect(html).toContain(`data-leaflet-file-href="/api/letaky/${id}/file"`);
    expect(html).toContain('data-leaflet-mime="pdf"');
    expect(html).toContain(`/api/letaky/${id}/cover`);
    expect(html).toContain('href="/letaky"');
    expect(html).not.toContain("/nabidky/");
    expect(html).not.toContain("/obchody/");
  });

  it("keeps the viewer shell even when the cover is unavailable", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletDetailView, { leaflet: { ...leaflet, coverHref: null } }),
    );

    expect(html).toContain('data-leaflet-viewer-shell="true"');
    expect(html).toContain(`data-leaflet-file-href="/api/letaky/${id}/file"`);
    expect(html).toContain("Billa");
  });
});
