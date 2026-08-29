import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function source(relative: string) {
  return fs.readFileSync(path.join(__dirname, relative), "utf8");
}

describe("/akce page contract", () => {
  it("používá sdílenou homepage kartu, shopping kontrakt a stránkovaný loader", () => {
    const page = source("page.tsx");
    expect(page).toContain("HomeOfferCarousel");
    expect(page).toContain("loadAkceOffersPage");
    expect(page).toContain("filterPublicOffers");
  });

  it("/hledani je alias a hlavní navigace zpřístupňuje klíčové produktové vstupy", () => {
    const alias = source("../hledani/page.tsx");
    const nav = source("../../components/AppNav.tsx");
    expect(alias).toContain("buildAkceAliasTarget");
    expect(alias).toContain("redirect(");
    expect(nav).toContain('{ href: "/akce", label: "Akce dnes" }');
    expect(nav).toContain('{ href: "/obchody", label: "Obchody" }');
    expect(nav).toContain('{ href: "/slevy", label: "Kategorie" }');
    expect(nav).toContain('href="/poloha"');
    expect(nav).toContain("Nastavit polohu");
    expect(nav).toContain("styles.brand");
    expect(nav).not.toContain('{ href: "/hledani", label:');
  });

  it("výsledky vyhledávání používají kartu s kanonickým detailem nabídky", () => {
    const page = source("page.tsx");
    expect(page).toContain("offerDetailHref");
  });

  it("vyhledávání je serverový GET formulář s jednoznačným prázdným stavem", () => {
    const page = source("page.tsx");
    expect(page).toContain('action="/akce"');
  });
});
