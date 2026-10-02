/**
 * Domovská stránka — kontrola naplnění „bodu 2“ (shrnutí produktu):
 * 2.1 hodnota: velké číslo (KPI)
 * 2.2 akce: vyhledávání → tabulka
 * 2.3 Esterka / cesta k plnému přehledu (Premium náhled)
 * 2.4 právní jistota: orientace, databáze, bez závazku
 *
 * Zdroj pravdy pro texty je `homeCopy.ts` + vybrané komponenty; žádný Supabase.
 */
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFeedSort } from "@/lib/feedSort";
import {
  HOME_CTR_C,
  HOME_EDUKACE,
  HOME_TERMINOLOGY_I,
  HOME_ESTERKA_PREVIEW,
  HOME_FOOTER_DISCLAIMER,
  HOME_MAIN_KPI,
  HOME_NABIDKOVA_KARTA,
  HOME_SEARCH,
  HLEDANI_CTR_C,
  HLEDANI_CTR_V,
  HLEDANI_ESTERKA,
  HLEDANI_LEGAL_J,
  HLEDANI_QUICK_SUMMARY,
  HLEDANI_UX_PRINCIPLES,
  FEED_SORT_OPTIONS,
  HLEDANI_RESULTS_CARDS,
  HLEDANI_STICKY_CTA,
  HOME_SEARCH_PAGE_HEADER,
  HOME_SEARCH_RESULTS,
  HOME_SEO,
  formatDiffAmountLabel,
} from "./homeCopy";
import { HomeMainKpiCard } from "./HomeMainKpiCard";
import { HomeSearchOnly } from "./HomeSearchOnly";
import { HomeHowItWorks } from "./HomeHowItWorks";
import { HomeEsterkaPreview } from "./HomeEsterkaPreview";
import { SearchResultsHeader } from "./SearchResultsHeader";
import { HledaniEsterkaTop } from "./HledaniEsterkaTop";
import { HledaniLegalSummary } from "./HledaniLegalSummary";
import { HledaniQuickSummary } from "./HledaniQuickSummary";

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({
    children,
    href,
    ...props
  }: {
    children?: import("react").ReactNode;
    href: string;
    [key: string]: unknown;
  }) => createElement("a", { href, ...props }, children),
}));

describe("Domovská stránka — bod 2 (marketing + právo)", () => {
  describe("2.1 prodává hodnotu (číslo)", () => {
    it("HOME_MAIN_KPI popisuje přehled rozdílů a vyhodnocení z databáze", () => {
      expect(HOME_MAIN_KPI.title.length).toBeGreaterThan(10);
      expect(HOME_MAIN_KPI.sub.toLowerCase()).toContain("orientační");
      expect(HOME_MAIN_KPI.foot.toLowerCase()).toContain("databáz");
    });

    it("L10 — hero (title + sub + foot) obsahuje orientační, databázi a „může“", () => {
      const hero = `${HOME_MAIN_KPI.title} ${HOME_MAIN_KPI.sub} ${HOME_MAIN_KPI.foot}`.toLowerCase();
      expect(hero).toContain("orientační");
      expect(hero).toContain("databáz");
      expect(hero).toContain("může");
    });

    it("CTR ukázka drží formát L2 (rozdíl v dostupných datech až N Kč)", () => {
      expect(HOME_CTR_C.mainKpi[1]).toBe(formatDiffAmountLabel(412));
    });

    it("HomeMainKpiCard zobrazí silné číslo ve formátu L2 při datech", () => {
      const html = renderToStaticMarkup(
        createElement(HomeMainKpiCard, {
          amountKc: 412,
          showStrongNumber: true,
        }),
      );
      expect(html).toContain("Rozdíl v dostupných datech až 412");
      expect(html).toContain("Kč");
      expect(html).toContain(HOME_MAIN_KPI.title);
    });

    it("HomeMainKpiCard bez výběru ukáže neutrální stav (ne falešné Kč)", () => {
      const html = renderToStaticMarkup(
        createElement(HomeMainKpiCard, {
          amountKc: 0,
          showStrongNumber: false,
        }),
      );
      expect(html).toContain("—");
    });
  });

  describe("3.F sticky CTA výsledků (copy)", () => {
    it("bez „kup“ a „objednat“ — Nabídková karta + sledování", () => {
      const t = `${HLEDANI_STICKY_CTA.addSelected} ${HLEDANI_STICKY_CTA.watch}`.toLowerCase();
      expect(t).not.toContain("kup");
      expect(t).not.toContain("objednat");
      expect(HLEDANI_STICKY_CTA.addSelected.toLowerCase()).toContain("nabídkov");
      expect(HLEDANI_STICKY_CTA.watch.toLowerCase()).toContain("sledovat");
    });
  });

  describe("3.E Esterka na stránce hledání (copy)", () => {
    it("horní pás + vložka mezi kartami — texty a odkaz na přehled", () => {
      expect(HLEDANI_ESTERKA.topTitle).toBe("Přehled Esterky");
      expect(HLEDANI_ESTERKA.topQuote.toLowerCase()).toContain("aktuálně dostupné nabídky");
      expect(HLEDANI_ESTERKA.topQuote).not.toMatch(/během.*dní/);
      expect(HLEDANI_ESTERKA.topCta).toContain("Esterky");
      expect(HLEDANI_ESTERKA.topMicro.toLowerCase()).toContain("orientační");
      expect(HLEDANI_ESTERKA.betweenQuote.toLowerCase()).toContain("aktuálně dostupných letákových dat");
      expect(HLEDANI_ESTERKA.betweenMicro.toLowerCase()).toContain("orientační");
    });

    it("HledaniEsterkaTop vykreslí mikrotext pod CTA", () => {
      const html = renderToStaticMarkup(createElement(HledaniEsterkaTop));
      expect(html).toContain(HLEDANI_ESTERKA.topMicro);
    });
  });

  describe("3.I terminologie — co jsme změnili (původní → nové)", () => {
    it("HOME_TERMINOLOGY_I a HOME_CTR_C.terminologyChangeI drží pět párů", () => {
      expect(HOME_TERMINOLOGY_I.pairs).toHaveLength(5);
      expect(HOME_TERMINOLOGY_I.pairs[0]).toEqual({
        from: "seznam produktů",
        to: "seznam nabídek",
      });
      expect(HOME_TERMINOLOGY_I.pairs[4]).toEqual({
        from: "nejlepší cena",
        to: "orientační výhodnost",
      });
      expect(HOME_CTR_C.terminologyChangeI).toBe(HOME_TERMINOLOGY_I.pairs);
    });
  });

  describe("3.H UX principy stránky /hledani", () => {
    it("HLEDANI_UX_PRINCIPLES — must / forbidden / allowed", () => {
      const must = HLEDANI_UX_PRINCIPLES.must.join(" ").toLowerCase();
      expect(must).toContain("scroll");
      expect(must).toContain("jednoduch");
      expect(must).toContain("paralýz");
      const forb = HLEDANI_UX_PRINCIPLES.forbidden.join(" ").toLowerCase();
      expect(forb).toContain("tabulk");
      expect(forb).toContain("graf");
      expect(forb).toContain("filtr");
      const ok = HLEDANI_UX_PRINCIPLES.allowed.join(" ").toLowerCase();
      expect(ok).toContain("číslo");
      expect(ok).toContain("status");
      expect(ok).toContain("pořad");
    });
  });

  describe("3.G CTR výsledků hledání (copy-ready)", () => {
    it("HLEDANI_CTR_C / HLEDANI_CTR_V — bloky jako v dokumentaci", () => {
      expect(HLEDANI_CTR_C.header[0]).toContain("Výsledky pro");
      expect(HLEDANI_CTR_C.header[0]).toContain("Sýr Apetito");
      expect(HLEDANI_CTR_C.summary[1]).toBe(formatDiffAmountLabel(40));
      expect(HLEDANI_CTR_C.card[1]).toContain("Možný rozdíl ceny až");
      expect(HLEDANI_CTR_C.esterka[2]).toBe(
        `🔒 ${HLEDANI_ESTERKA.topCta}`,
      );
      expect(HLEDANI_CTR_C.esterka[3]).toBe(HLEDANI_ESTERKA.topMicro);
      expect(HLEDANI_CTR_V.header).toEqual(HLEDANI_CTR_C.header);
      expect(HLEDANI_CTR_V.edukaceParagraphs).toEqual([
        HOME_EDUKACE.p1,
        HOME_EDUKACE.p2,
      ]);
    });
  });

  describe("3.J právní ochrana /hledani", () => {
    it("HLEDANI_LEGAL_J — shrnutí a CTR legalJ", () => {
      expect(HLEDANI_LEGAL_J.notList).toHaveLength(3);
      expect(HLEDANI_LEGAL_J.isLine.toLowerCase()).toContain("rozhodovac");
      expect(HLEDANI_LEGAL_J.isLine.toLowerCase()).toContain("letákov");
      expect(HLEDANI_CTR_C.legalJ[0]).toBe(HLEDANI_LEGAL_J.summaryTitle);
      expect(HLEDANI_CTR_C.legalJ).toContain("není katalog");
    });

    it("karta uvádí databázi; Esterka ‚orientační‘", () => {
      expect(HLEDANI_RESULTS_CARDS.cardMicro.toLowerCase()).toContain("databáz");
      expect(HLEDANI_ESTERKA.topMicro.toLowerCase()).toContain("orientační");
      expect(HLEDANI_ESTERKA.betweenMicro.toLowerCase()).toContain("orientační");
    });

    it("hlavička má mikrodisclaimer (orientační charakter)", () => {
      expect(HOME_SEARCH_PAGE_HEADER.microDisclaimer.toLowerCase()).toContain(
        "orientační",
      );
    });

    it("HledaniLegalSummary vykreslí shrnutí", () => {
      const html = renderToStaticMarkup(createElement(HledaniLegalSummary));
      expect(html).toContain(HLEDANI_LEGAL_J.summaryTitle);
      expect(html).toContain("není leták");
      expect(html).toContain(HLEDANI_LEGAL_J.isLine);
    });
  });

  describe("3.C hlavička výsledků (/hledani?q=)", () => {
    it("HOME_SEARCH_PAGE_HEADER — H1 prefix, podtext, mikrodisclaimer", () => {
      expect(HOME_SEARCH_PAGE_HEADER.h1Prefix).toContain("Výsledky pro");
      expect(HOME_SEARCH_PAGE_HEADER.sub.toLowerCase()).toContain("databáz");
      expect(HOME_SEARCH_PAGE_HEADER.microDisclaimer.toLowerCase()).toContain(
        "orientační",
      );
    });

    it("SearchResultsHeader vykreslí H1 s uvozovkami a podtexty", () => {
      const html = renderToStaticMarkup(
        createElement(SearchResultsHeader, { queryDisplay: "Sýr Apetito" }),
      );
      expect(html).toContain("Výsledky pro");
      expect(html).toContain("„Sýr Apetito“");
      expect(html).toContain(HOME_SEARCH_PAGE_HEADER.sub);
      expect(html).toContain(HOME_SEARCH_PAGE_HEADER.microDisclaimer);
    });
  });

  describe("3.A výsledky vyhledávání — rozhodovací feed (copy)", () => {
    it("nadpis a lead zdůrazňují rozhodnutí teď/počkat a výhodnost, ne katalog", () => {
      expect(HOME_SEARCH_RESULTS.heading.toLowerCase()).toContain("rozhodovac");
      const t = HOME_SEARCH_RESULTS.lead.toLowerCase();
      expect(t).toContain("orientač");
      expect(t).toContain("katalog");
      expect(t).toContain("leták");
      expect(t).toContain("databáz");
    });

    it("skrytý popisek tabulky opakuje účel feedu pro čtečky obrazovky", () => {
      const c = HOME_SEARCH_RESULTS.tableCaptionSr.toLowerCase();
      expect(c).toContain("rozhodovac");
      expect(c).toContain("katalog");
    });
  });

  describe("2.2 vede na akci (vyhledávání)", () => {
    it("placeholder a hint vedou uživatele k dotazu v tabulce", () => {
      expect(HOME_SEARCH.placeholder.length).toBeGreaterThan(15);
      expect(HOME_SEARCH.hint.toLowerCase()).toContain("orientační");
    });

    it("HomeSearchOnly: GET na /hledani, parametr q, odeslání „Hledat“", () => {
      const html = renderToStaticMarkup(
        createElement(HomeSearchOnly, { defaultSearch: "mléko" }),
      );
      expect(html).toContain('method="get"');
      expect(html).toContain('action="/hledani"');
      expect(html).toContain('name="q"');
      expect(html).toContain("Hledat");
      expect(html).toContain("mléko");
    });
  });

  describe("2.3 motivuje k plnému přehledu (Esterka → /prehled)", () => {
    it("náhled Esterky má titulek, citát a mikrotext o orientaci", () => {
      expect(HOME_ESTERKA_PREVIEW.title).toMatch(/Esterka/i);
      expect(HOME_ESTERKA_PREVIEW.lockCta.length).toBeGreaterThan(5);
      expect(HOME_ESTERKA_PREVIEW.micro.toLowerCase()).toContain("orientační");
    });

    it("CTR esterka blokuje kompletní copy včetně 🔒 CTA", () => {
      expect(HOME_CTR_C.esterka[2]).toContain("🔒");
      expect(HOME_CTR_C.esterka[2]).toContain(HOME_ESTERKA_PREVIEW.lockCta);
    });

    it("Nabídková karta náhled — orientační rozdíl a CTA na Nabídkovou kartu", () => {
      expect(HOME_NABIDKOVA_KARTA.lineLabel.toLowerCase()).toContain(
        "orientační",
      );
      expect(HOME_NABIDKOVA_KARTA.cta.toLowerCase()).toContain("nabídkov");
    });

    it("HomeEsterkaPreview má odkaz na /zrnka (plný přehled / Esterka)", () => {
      const html = renderToStaticMarkup(createElement(HomeEsterkaPreview));
      expect(html).toContain('href="/zrnka"');
      expect(html).toContain(HOME_ESTERKA_PREVIEW.title);
    });
  });

  describe("2.4 právně bezpečná (žádná garance, data z DB, rozptyl reality)", () => {
    it("HOME_SEO zdůrazňuje orientační charakter", () => {
      expect(HOME_SEO.description.toLowerCase()).toContain("orientační");
      expect(HOME_SEO.description.toLowerCase()).not.toContain("záru");
    });

    it("footer disclaimer (L1) — orientační, letáková data, rozptyl u prodejny", () => {
      const t = HOME_FOOTER_DISCLAIMER.toLowerCase();
      expect(t).toContain("orientační");
      expect(t).toContain("letákov");
      expect(t).toContain("prodejn");
      expect(t).toContain("lišit");
    });

    it("edukace říká databázi a možný rozptyl vůči prodejně", () => {
      expect(HOME_EDUKACE.p1.toLowerCase()).toContain("orientační");
      expect(HOME_EDUKACE.p2.toLowerCase()).toContain("databáz");
      expect(HOME_EDUKACE.p2.toLowerCase()).toContain("lišit");
    });

    it("HomeHowItWorks renderuje oba odstavce z HOME_EDUKACE", () => {
      const html = renderToStaticMarkup(createElement(HomeHowItWorks));
      expect(html).toContain(HOME_EDUKACE.title);
      expect(html).toContain(HOME_EDUKACE.p1);
      expect(html).toContain(HOME_EDUKACE.p2);
    });

    it("footer v CTR odpovídá HOME_FOOTER_DISCLAIMER", () => {
      expect(HOME_CTR_C.footer).toBe(HOME_FOOTER_DISCLAIMER);
    });
  });

  /**
   * Jeden průchod: ověří, že zůstaly splněné všechny dohodnuté prvky stránky výsledků /hledani
   * (hlavička + disclaimer, KPI, řazení, Esterka, sticky CTA, CTR, UX, terminologie, právní rámec).
   */
  describe("Souhrn — všechny prvky /hledani splněny", () => {
    it("checklist C–J: copy, řazení, komponenty a právní ochrana", () => {
      // C.1 — hlavička + disclaimer nahoře
      expect(HOME_SEARCH_PAGE_HEADER.h1Prefix).toContain("Výsledky pro");
      expect(HOME_SEARCH_PAGE_HEADER.sub.toLowerCase()).toContain("databáz");
      expect(HOME_SEARCH_PAGE_HEADER.microDisclaimer.toLowerCase()).toContain(
        "orientační",
      );
      const headerHtml = renderToStaticMarkup(
        createElement(SearchResultsHeader, { queryDisplay: "test" }),
      );
      expect(headerHtml).toContain(HOME_SEARCH_PAGE_HEADER.microDisclaimer);

      // C.2 — mini KPI (velké číslo + titulek)
      expect(HLEDANI_QUICK_SUMMARY.title.length).toBeGreaterThan(3);
      expect(HLEDANI_QUICK_SUMMARY.foot.toLowerCase()).toContain("letákov");
      const kpiHtml = renderToStaticMarkup(
        createElement(HledaniQuickSummary, {
          amountKc: 40,
          showStrongNumber: true,
        }),
      );
      expect(kpiHtml).toContain("40");
      expect(kpiHtml).toContain(HLEDANI_QUICK_SUMMARY.title);

      // D — řazení: 4 režimy, výchozí při hledání = největší rozdíl ceny
      expect(FEED_SORT_OPTIONS).toHaveLength(4);
      expect(FEED_SORT_OPTIONS[0].value).toBe("savings_desc");
      expect(
        parseFeedSort(undefined, {
          page: "hledani",
          hasSearchQuery: true,
        }),
      ).toBe("savings_desc");

      // E — Esterka + „orientační“
      expect(HLEDANI_ESTERKA.topMicro.toLowerCase()).toContain("orientační");
      expect(HLEDANI_ESTERKA.betweenMicro.toLowerCase()).toContain(
        "orientační",
      );
      const esterkaTopHtml = renderToStaticMarkup(
        createElement(HledaniEsterkaTop),
      );
      expect(esterkaTopHtml).toContain(HLEDANI_ESTERKA.topMicro);

      // F — sticky CTA (bez „kup“ / „objednat“)
      const sticky = `${HLEDANI_STICKY_CTA.addSelected} ${HLEDANI_STICKY_CTA.watch}`.toLowerCase();
      expect(sticky).not.toContain("kup");
      expect(sticky).not.toContain("objednat");
      expect(sticky).toContain("nabídkov");
      expect(sticky).toContain("sledovat");

      // G — CTR výsledků (bloky + legalJ)
      expect(HLEDANI_CTR_C.header.length).toBeGreaterThanOrEqual(3);
      expect(HLEDANI_CTR_C.summary[1]).toBe(formatDiffAmountLabel(40));
      expect(HLEDANI_CTR_C.card[1]).toContain("Možný rozdíl ceny");
      expect(HLEDANI_CTR_C.esterka).toHaveLength(4);
      expect(HLEDANI_CTR_C.legalJ).toHaveLength(
        3 + HLEDANI_LEGAL_J.notList.length,
      );
      expect(HLEDANI_CTR_V.header).toEqual(HLEDANI_CTR_C.header);
      expect(HLEDANI_CTR_V.edukaceParagraphs).toHaveLength(2);

      // H — UX principy
      expect(HLEDANI_UX_PRINCIPLES.must.length).toBeGreaterThan(0);
      expect(HLEDANI_UX_PRINCIPLES.forbidden.join(" ")).toContain("tabulk");

      // I — terminologie (5 párů, v CTR)
      expect(HOME_TERMINOLOGY_I.pairs).toHaveLength(5);
      expect(HOME_CTR_C.terminologyChangeI).toBe(HOME_TERMINOLOGY_I.pairs);

      // J — právní ochrana: karta „z databáze“, shrnutí, blok v UI
      expect(HLEDANI_RESULTS_CARDS.cardMicro.toLowerCase()).toContain("databáz");
      expect(HLEDANI_LEGAL_J.notList).toEqual([
        "není katalog",
        "není leták",
        "není e-shop",
      ]);
      const legalHtml = renderToStaticMarkup(
        createElement(HledaniLegalSummary),
      );
      expect(legalHtml).toContain(HLEDANI_LEGAL_J.summaryTitle);
      expect(legalHtml).toContain(HLEDANI_LEGAL_J.isLine);
    });
  });
});

