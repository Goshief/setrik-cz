import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  LetakyEmptyState,
  LetakyErrorState,
} from "./LetakyPageStates";
import LetakyLoading from "./loading";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => createElement("a", { href, ...props }, children),
}));

describe("/letaky route states", () => {
  it("zobrazuje srozumitelný průběžný stav načítání", () => {
    const html = renderToStaticMarkup(createElement(LetakyLoading));
    expect(html).toContain('role="status"');
    expect(html).toContain('data-testid="letaky-loading-state"');
    expect(html).toContain("Načítáme letáky");
  });

  it("odliší prázdný katalog od chyby a neukáže falešné obchody", () => {
    const empty = renderToStaticMarkup(createElement(LetakyEmptyState));
    expect(empty).toContain('data-testid="letaky-empty-state"');
    expect(empty).toContain("Teď nemáme žádný aktuálně platný leták");
    expect(empty).toContain('href="/akce"');
    expect(empty).not.toContain("Lidl");
    expect(empty).not.toContain("Kaufland");
    expect(empty).not.toContain('href="/nabidky/');

    const error = renderToStaticMarkup(createElement(LetakyErrorState));
    expect(error).toContain('role="alert"');
    expect(error).toContain('data-testid="letaky-error-state"');
    expect(error).toContain('href="/letaky"');
    expect(error).not.toContain("Žádný aktuálně platný leták");
  });

  it("katalog hydratuje z /api/letaky a detail otevírá dokument přes serverový signed URL", () => {
    const catalog = readFileSync(new URL("./LetakyCatalogLive.tsx", import.meta.url), "utf8");
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    const detail = readFileSync(new URL("./[id]/page.tsx", import.meta.url), "utf8");
    const viewer = readFileSync(new URL("./[id]/LeafletViewer.tsx", import.meta.url), "utf8");
    const fileRoute = readFileSync(
      new URL("../api/letaky/[id]/file/route.ts", import.meta.url),
      "utf8",
    );
    const fileAccess = readFileSync(
      new URL("../../lib/leafletDocumentAccess.ts", import.meta.url),
      "utf8",
    );
    expect(page).toContain("loadActiveLeaflets");
    expect(page).toContain("export const revalidate = 900");
    expect(page).toContain("LetakyCatalogLive");
    expect(page).not.toContain("LetakyErrorState");
    expect(catalog).toContain("ACTIVE_LEAFLETS_API_PATH");
    expect(detail).toContain("loadActiveLeafletById");
    expect(detail).toContain("loadActiveOffersForLeaflet");
    expect(detail).toContain("offerDetailPath(buildOfferSlug(offer))");
    expect(viewer).toContain("leafletFileApiPath");
    expect(fileRoute).toContain("resolveLeafletFileUrl");
    expect(fileAccess).toContain("createSignedUrl");
    expect(fileAccess).toContain("getSupabaseAdmin");
    expect(fileRoute).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");
  });
});
