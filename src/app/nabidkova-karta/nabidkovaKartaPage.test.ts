import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  formatDiffAmountLabel,
  HOME_CTR_C,
  HOME_EDUKACE,
  HOME_NABIDKOVA_KARTA,
  LEGAL_L5_ESTERKA_DISCLAIMER,
  NABIDKOVA_KARTA_CTR_C,
  NABIDKOVA_KARTA_CTR_V,
  NABIDKOVA_KARTA_PAGE,
  NABIDKOVA_KARTA_SEO,
  NABIDKOVA_KARTA_LEGAL_G,
  NABIDKOVA_KARTA_RENAME_F,
  NABIDKOVA_KARTA_STRUCTURE_C,
  NABIDKOVA_KARTA_UX_E,
} from "../homeCopy";
import { NabidkovaKartaPageGoal } from "./NabidkovaKartaPageGoal";

/**
 * Jeden průchod: A–G + náhled na domě + CTR odvozené ze struktury (žádný rozpad copy).
 */
describe("Nabídková karta — 4. checklist A–G (vše splněno)", () => {
  it("A cíl, B SEO, C struktura, D CTR, E UX, F přejmenování, G právní ochrana — konzistence", () => {
    const goal = NABIDKOVA_KARTA_PAGE.goal;
    const S = NABIDKOVA_KARTA_STRUCTURE_C;

    // A — cíl + CTR domů
    expect(goal.feelings).toHaveLength(3);
    expect(HOME_CTR_C.nabidkovaKartaPageA).toEqual([
      goal.sectionTitle,
      goal.intro,
      ...goal.feelings,
      goal.notIntro,
      ...goal.notList,
      `${goal.isLead} ${goal.isLine}`,
    ]);

    // B — SEO + CTR
    expect(HOME_CTR_C.nabidkovaKartaSeo).toEqual([
      NABIDKOVA_KARTA_SEO.title,
      NABIDKOVA_KARTA_SEO.description,
    ]);
    expect(NABIDKOVA_KARTA_SEO.title.toLowerCase()).toContain("orientační");

    // C — struktura (ne e-shopové CTA, KPI z DB)
    expect(S.mainKpi.sub.toLowerCase()).toContain("orientační");
    expect(S.mainKpi.sub.toLowerCase()).toContain("rozdíl");
    expect(S.mainKpi.micro.toLowerCase()).toContain("databáz");
    const cta = `${S.cta.primary} ${S.cta.secondary}`.toLowerCase();
    expect(cta).not.toMatch(/koupit|objednat|rezervovat/);
    expect(S.scenariosPreview.cards).toHaveLength(3);

    // D — CTR C odvozené ze struktury (hlavní blok + Esterka)
    expect(NABIDKOVA_KARTA_CTR_C.mainBlock).toEqual([
      S.mainKpi.title,
      formatDiffAmountLabel(182),
      S.mainKpi.sub,
      S.mainKpi.micro,
    ]);
    expect(NABIDKOVA_KARTA_CTR_C.esterka).toEqual([
      S.esterkaPremium.title,
      S.esterkaPremium.quote,
      `🔒 ${S.esterkaPremium.lockCta}`,
      S.esterkaPremium.micro,
    ]);
    expect(NABIDKOVA_KARTA_CTR_V.mainBlock).toEqual(NABIDKOVA_KARTA_CTR_C.mainBlock);
    expect(NABIDKOVA_KARTA_CTR_V.edukaceParagraphs).toEqual([
      HOME_EDUKACE.p1,
      HOME_EDUKACE.p2,
    ]);

    // E — UX
    expect(NABIDKOVA_KARTA_UX_E.mustFeel).toHaveLength(4);
    expect(NABIDKOVA_KARTA_UX_E.forbidden).toHaveLength(4);
    expect(NABIDKOVA_KARTA_UX_E.required).toHaveLength(4);

    // F — přejmenování
    expect(NABIDKOVA_KARTA_RENAME_F.pairs).toHaveLength(5);
    expect(NABIDKOVA_KARTA_RENAME_F.pairs[0].to).toBe("Nabídková karta");

    // G — právní ochrana
    expect(NABIDKOVA_KARTA_LEGAL_G.mustConvey).toContain("orientační rozdíl");
    expect(NABIDKOVA_KARTA_LEGAL_G.mustConvey).toContain("na základě dat");
    expect(NABIDKOVA_KARTA_LEGAL_G.summary.notCart).toContain("košík");
    expect(NABIDKOVA_KARTA_LEGAL_G.summary.isLine.toLowerCase()).toContain(
      "osobní přehled",
    );

    // Náhled na domě — titulek a orientační řádek
    expect(HOME_CTR_C.nabidkovaKarta[0]).toBe(HOME_NABIDKOVA_KARTA.title);
    expect(HOME_CTR_C.nabidkovaKarta[1].toLowerCase()).toContain("orientační");
    expect(HOME_CTR_C.nabidkovaKarta[2]).toBe(HOME_NABIDKOVA_KARTA.cta);

    // Sekce cíl se vykreslí (A v UI)
    const html = renderToStaticMarkup(createElement(NabidkovaKartaPageGoal));
    expect(html).toContain(goal.sectionTitle);
    expect(html).toContain(goal.isLine);
  });
});

describe("Nabídková karta — 4. G právní ochrana", () => {
  it("NABIDKOVA_KARTA_LEGAL_G — musí / nesmí / klíčový moment / shrnutí", () => {
    const g = NABIDKOVA_KARTA_LEGAL_G;
    expect(g.mustConvey.join(" ").toLowerCase()).toContain("orientační");
    expect(g.mustConvey.join(" ").toLowerCase()).toContain("rozdíl");
    expect(g.mustConvey.join(" ").toLowerCase()).toContain("základě dat");
    const never = g.mustNever.join(" ").toLowerCase();
    expect(never).toContain("slib");
    expect(never).toContain("garanc");
    expect(g.keyMoment.toLowerCase()).toContain("hodnot");
    expect(g.keyMoment).toContain("Premium");
    expect(g.summary.title).toBe("Shrnutí");
    expect(g.summary.notCart.toLowerCase()).toContain("košík");
    expect(g.summary.isLine.toLowerCase()).toContain("osobní přehled");
    expect(g.summary.isLine.toLowerCase()).toContain("leták");
  });
});

describe("Nabídková karta — 4. F přejmenování (původní → nové)", () => {
  it("NABIDKOVA_KARTA_RENAME_F — pět párů", () => {
    const p = NABIDKOVA_KARTA_RENAME_F.pairs;
    expect(p).toHaveLength(5);
    expect(p.map((x) => x.from)).toEqual([
      "Košík",
      "Ušetříš",
      "Kup",
      "Nevyplatí se",
      "Rozhodnutí",
    ]);
    expect(p.map((x) => x.to)).toEqual([
      "Nabídková karta",
      "Rozdíl v dostupných datech až X Kč",
      "Dává smysl řešit",
      "Méně výhodné",
      "Doporučení",
    ]);
  });
});

describe("Nabídková karta — 4. E UX principy", () => {
  it("NABIDKOVA_KARTA_UX_E — pocit / zákazy / povinné prvky", () => {
    const feel = NABIDKOVA_KARTA_UX_E.mustFeel.join(" ").toLowerCase();
    expect(feel).toContain("klid");
    expect(feel).toContain("kontrol");
    expect(feel).toContain("jistot");
    expect(feel).toContain("řeší");
    const forb = NABIDKOVA_KARTA_UX_E.forbidden.join(" ").toLowerCase();
    expect(forb).toContain("chaos");
    expect(forb).toContain("tabulk");
    expect(forb).toContain("kalkulač");
    expect(forb).toContain("filtr");
    const req = NABIDKOVA_KARTA_UX_E.required.join(" ").toLowerCase();
    expect(req).toContain("číslo");
    expect(req).toContain("status");
    expect(req).toContain("textu");
    expect(req).toContain("krok");
  });
});

describe("Nabídková karta — 4. D CTR C / CTR V (copy-ready)", () => {
  it("NABIDKOVA_KARTA_CTR_C — hlavní blok, položka, Esterka", () => {
    expect(NABIDKOVA_KARTA_CTR_C.mainBlock[1]).toBe(formatDiffAmountLabel(182));
    expect(NABIDKOVA_KARTA_CTR_C.item[0]).toContain("Apetito");
    expect(NABIDKOVA_KARTA_CTR_C.item[2]).toBe("Může se vyplatit počkat");
    expect(NABIDKOVA_KARTA_CTR_C.esterka[2]).toBe(
      `🔒 ${NABIDKOVA_KARTA_STRUCTURE_C.esterkaPremium.lockCta}`,
    );
    expect(NABIDKOVA_KARTA_CTR_C.esterka[3]).toBe(LEGAL_L5_ESTERKA_DISCLAIMER);
  });

  it("NABIDKOVA_KARTA_CTR_V rozšíří o edukaci", () => {
    expect(NABIDKOVA_KARTA_CTR_V.mainBlock).toEqual(NABIDKOVA_KARTA_CTR_C.mainBlock);
    expect(NABIDKOVA_KARTA_CTR_V.edukaceParagraphs).toEqual([
      HOME_EDUKACE.p1,
      HOME_EDUKACE.p2,
    ]);
  });
});

describe("Nabídková karta — 4. B URL + SEO", () => {
  it("NABIDKOVA_KARTA_SEO a CTR nabidkovaKartaSeo", () => {
    expect(NABIDKOVA_KARTA_SEO.title).toContain("Šetřík");
    expect(NABIDKOVA_KARTA_SEO.description.toLowerCase()).toContain(
      "orientační",
    );
    expect(HOME_CTR_C.nabidkovaKartaSeo).toEqual([
      NABIDKOVA_KARTA_SEO.title,
      NABIDKOVA_KARTA_SEO.description,
    ]);
  });
});

describe("Nabídková karta — 4. C struktura stránky", () => {
  it("hlavní karta, Esterka Premium, CTA a preview — copy", () => {
    expect(NABIDKOVA_KARTA_STRUCTURE_C.mainKpi.title).toContain("Souhrn");
    expect(NABIDKOVA_KARTA_STRUCTURE_C.mainKpi.micro.toLowerCase()).toContain(
      "databáz",
    );
    expect(NABIDKOVA_KARTA_STRUCTURE_C.esterkaPremium.title).toMatch(/Esterka/i);
    const cta = `${NABIDKOVA_KARTA_STRUCTURE_C.cta.primary} ${NABIDKOVA_KARTA_STRUCTURE_C.cta.secondary}`.toLowerCase();
    expect(cta).not.toContain("koupit");
    expect(cta).not.toContain("objednat");
    expect(cta).not.toContain("rezervovat");
    expect(NABIDKOVA_KARTA_STRUCTURE_C.scenariosPreview.cards).toHaveLength(3);
  });
});

describe("Nabídková karta — 4. A cíl stránky", () => {
  it("NABIDKOVA_KARTA_PAGE.goal obsahuje pocit, zápory a definici panelu", () => {
    const g = NABIDKOVA_KARTA_PAGE.goal;
    expect(g.feelings).toHaveLength(3);
    expect(g.feelings.join(" ")).toContain("orientační");
    expect(g.notList).toContain("checklist");
    expect(g.notList).toContain("klasický košík");
    expect(g.isLine.toLowerCase()).toContain("rozhodovac");
    expect(g.isLine.toLowerCase()).toContain("letákov");
  });

  it("HOME_CTR_C.nabidkovaKartaPageA odpovídá goal (CTR)", () => {
    const g = NABIDKOVA_KARTA_PAGE.goal;
    expect(HOME_CTR_C.nabidkovaKartaPageA[0]).toBe(g.sectionTitle);
    expect(HOME_CTR_C.nabidkovaKartaPageA).toContain(g.feelings[0]);
    expect(HOME_CTR_C.nabidkovaKartaPageA).toContain("checklist");
    expect(HOME_CTR_C.nabidkovaKartaPageA.at(-1)).toBe(
      `${g.isLead} ${g.isLine}`,
    );
  });

  it("NabidkovaKartaPageGoal vykreslí sekci", () => {
    const html = renderToStaticMarkup(createElement(NabidkovaKartaPageGoal));
    expect(html).toContain(NABIDKOVA_KARTA_PAGE.goal.sectionTitle);
    expect(html).toContain(NABIDKOVA_KARTA_PAGE.goal.isLine);
  });
});
