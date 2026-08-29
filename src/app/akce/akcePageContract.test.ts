import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("/akce page contract", () => {
  it("používá sdílenou homepage kartu, shopping kontrakt a stránkovaný loader", () => {
    const page = source("./page.tsx");
    expect(page).toContain('HomeOfferCarousel } from "@/app/HomeOfferCarousel"');
    expect(page).toContain("loadAkceOffersPage(filters)");
    const loader = source("../../lib/akceOffersPage.ts");
    expect(loader).toContain("const READ_CHUNK_SIZE = 1000");
    expect(loader).toContain("new AbortController()");
    expect(loader).toContain("signal,");
    expect(loader).toContain('endpoint.searchParams.set("select", AKCE_VISIBLE_SELECT)');
    expect(loader).toContain('endpoint.searchParams.set("is_active_today", "eq.true")');
    expect(loader).toContain('cache: "no-store"');
    expect(loader).not.toContain('.select("*")');
    expect(loader).toContain("clearTimeout(timeout)");
    expect(page).toContain("maxCards={result.pageSize}");
    expect(page).toContain("buildAkceHref(filters, result.page + 1)");
    expect(page).toContain('action="/akce"');
  });

  it("/hledani je alias a hlavní navigace zpřístupňuje klíčové produktové vstupy", () => {
    const alias = source("../hledani/page.tsx");
    const nav = source("../../components/AppNav.tsx");
    expect(alias).toContain("buildAkceAliasTarget");
    expect(alias).toContain("redirect(");
    expect(nav).toContain('{ href: "/", label: "Domů" }');
    expect(nav).toContain('{ href: "/akce", label: "Akce" }');
    expect(nav).toContain('{ href: "/slevy", label: "Kategorie" }');
    expect(nav).toContain('aria-haspopup="dialog"');
    expect(nav).toContain("<LocationPicker modal");
    expect(nav).toContain("Nastavit polohu");
    expect(nav).toContain("styles.brand");
    expect(nav).not.toContain('{ href: "/hledani", label:');
  });

  it("výsledky vyhledávání používají kartu s kanonickým detailem nabídky", () => {
    const page = source("./page.tsx");
    const carousel = source("../HomeOfferCarousel.tsx");
    expect(page).toContain("<HomeOfferCarousel");
    expect(page).toContain('id="akce-results-title"');
    expect(page).toContain("Výsledky nabídek");
    expect(carousel).toContain("const href = card.detailPath");
    expect(carousel).toContain("<Link href={href}");
  });

  it("vyhledávání je serverový GET formulář s jednoznačným prázdným stavem", () => {
    const page = source("./page.tsx");
    const combobox = source("./AkceSearchCombobox.tsx");
    const states = source("./AkcePageStates.tsx");
    expect(page).toContain(
      "key={buildAkceHref(filters, 1)}",
    );
    expect(page).toContain('method="get"');
    expect(page).toContain('action="/akce"');
    expect(page).toContain("<AkceSearchCombobox");
    expect(page).toContain("options={result.searchSuggestions}");
    expect(combobox).toContain('role="combobox"');
    expect(combobox).toContain('role="listbox"');
    expect(combobox).toContain('role="option"');
    expect(combobox).toContain("aria-activedescendant");
    expect(combobox).toContain("currentQueryString");
    expect(page).toContain("<AkceEmptyState />");
    expect(states).toContain('data-testid="akce-empty-state"');
    expect(states).toContain("Žádné odpovídající nabídky");
    expect(states).toContain("Zobrazit všechny aktivní nabídky");
  });
});
