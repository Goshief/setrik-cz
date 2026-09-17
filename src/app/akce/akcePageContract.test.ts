import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("/akce page contract", () => {
  it("používá sdílenou homepage kartu, shopping kontrakt a leaflet-only stránkovaný loader", () => {
    const page = source("./page.tsx");
    const catalog = source("./AkceCatalogLive.tsx");
    expect(page).toContain('export const dynamic = "force-static"');
    expect(page).toContain('AkceCatalogLive } from "./AkceCatalogLive"');
    expect(page).toContain(
      'loadLeafletAkceOffersPage } from "@/lib/akceLeafletOnly"',
    );
    expect(page).toContain(
      "loadLeafletAkceOffersPage(DEFAULT_AKCE_FILTERS)",
    );
    expect(page).toContain("LETÁKOVÁ AKCE");
    expect(catalog).toContain('HomeOfferCarousel } from "@/app/HomeOfferCarousel"');
    const loader = source("../../lib/akceLeafletOnly.ts");
    expect(loader).toContain("const READ_CHUNK_SIZE = 1000");
    expect(loader).toContain("new AbortController()");
    expect(loader).toContain("signal,");
    expect(loader).toContain('new URL("/rest/v1/rpc/get_active_leaflet_offers", supabaseUrl)');
    expect(loader).toContain('endpoint.searchParams.set("select", AKCE_VISIBLE_SELECT)');
    expect(loader).toContain(".filter(isLeafletOffer)");
    expect(loader).toContain("const raw = await fetchAllLeafletOffers(controller.signal)");
    expect(loader).toContain("prepareAkcePublicOffers(raw, todayYmd)");
    expect(loader).toContain("filterAndPaginateAkceOffers(");
    expect(loader).not.toContain("recoveryOfferRows");
    expect(loader).not.toContain("loadAkceOffersPage(");
    expect(loader).not.toContain("shouldFallbackToPublicAkceCatalog");
    expect(loader).toContain('cache: "no-store"');
    expect(loader).not.toContain('.select("*")');
    expect(loader).toContain("clearTimeout(timeout)");
    expect(catalog).toContain("maxCards={result.pageSize}");
    expect(catalog).toContain("buildAkceHref(filters, result.page + 1)");
    expect(catalog).toContain('action="/akce"');
  });

  it("/hledani je alias a hlavní navigace zpřístupňuje klíčové produktové vstupy", () => {
    const alias = source("../hledani/page.tsx");
    const nav = source("../../components/AppNav.tsx");
    expect(alias).toContain("buildAkceAliasTarget");
    expect(alias).toContain("redirect(");
    expect(nav).toContain('{ href: "/", label: "Domů" }');
    expect(nav).toContain('{ href: "/akce", label: "Akce" }');
    expect(nav).toContain('{ href: "/letaky", label: "Letáky" }');
    expect(nav).toContain('href="/poloha"');
    expect(nav).toContain("Nastavit polohu");
    expect(nav).toContain("styles.brand");
    expect(nav).not.toContain('{ href: "/hledani", label:');
  });

  it("výsledky vyhledávání používají kartu s kanonickým detailem nabídky", () => {
    const catalog = source("./AkceCatalogLive.tsx");
    const carousel = source("../HomeOfferCarousel.tsx");
    expect(catalog).toContain("<HomeOfferCarousel");
    expect(catalog).toContain('id="akce-results-title"');
    expect(catalog).toContain("Výsledky nabídek");
    expect(carousel).toContain("const href = card.detailPath");
    expect(carousel).toContain("<Link href={href}");
  });

  it("vyhledávání je serverový GET formulář s jednoznačným prázdným stavem", () => {
    const catalog = source("./AkceCatalogLive.tsx");
    const combobox = source("./AkceSearchCombobox.tsx");
    const states = source("./AkcePageStates.tsx");
    expect(catalog).toContain("key={buildAkceHref(filters, 1)}");
    expect(catalog).toContain('method="get"');
    expect(catalog).toContain('action="/akce"');
    expect(catalog).toContain("<AkceSearchCombobox");
    expect(catalog).toContain("options={result.searchSuggestions}");
    expect(combobox).toContain('role="combobox"');
    expect(combobox).toContain('role="listbox"');
    expect(combobox).toContain('role="option"');
    expect(combobox).toContain("aria-activedescendant");
    expect(combobox).toContain("currentQueryString");
    expect(catalog).toContain("<AkceEmptyState />");
    expect(states).toContain('data-testid="akce-empty-state"');
    expect(states).toContain("Žádné odpovídající nabídky");
    expect(states).toContain("Zobrazit všechny aktivní nabídky");
  });
});
