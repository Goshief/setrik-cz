import { describe, it, expect } from "vitest";
import { buildHledaniMetadata, formatQueryForSeoDisplay } from "./searchSeo";

describe("searchSeo", () => {
  describe("formatQueryForSeoDisplay", () => {
    it("formátuje víceslovný dotaz pro title/description", () => {
      expect(formatQueryForSeoDisplay("sýr apetito")).toBe("Sýr Apetito");
    });

    it("jedno slovo: počáteční velké písmeno", () => {
      expect(formatQueryForSeoDisplay("apetito")).toBe("Apetito");
    });
  });

  describe("buildHledaniMetadata", () => {
    it("pro dotaz odpovídá zadání B (title + description + canonical s q)", () => {
      const m = buildHledaniMetadata("apetito");
      expect(m.title).toEqual({
        absolute: "Apetito – porovnání letákových nabídek | Šetřík",
      });
      expect(m.description).toBe(
        "Přehled dostupných letákových nabídek pro položku Apetito. Orientační porovnání cen a doporučení na základě databáze.",
      );
      expect(m.alternates?.canonical).toBe("/hledani?q=apetito");
    });

    it("bez q: obecná stránka hledání", () => {
      const m = buildHledaniMetadata("  ");
      expect(m.title).not.toEqual({
        absolute: "Apetito – porovnání letákových nabídek | Šetřík",
      });
      expect(m.alternates?.canonical).toBe("/hledani");
    });
  });
});
