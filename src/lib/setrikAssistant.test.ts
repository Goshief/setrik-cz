import { describe, expect, it } from "vitest";
import { answerSetrikAssistant } from "./setrikAssistant";

describe("Setrik assistant", () => {
  it("směruje nákupní seznam na správnou stránku", () => {
    const reply = answerSetrikAssistant("Jak najdu nejlevnější obchod pro nákupní seznam?");
    expect(reply.href).toBe("/muj-nakupni-seznam");
    expect(reply.text).toContain("nákupní");
  });

  it("vysvětlí hlídač ceny bez tvrzení o serverovém push", () => {
    const reply = answerSetrikAssistant("Jak funguje hlídač ceny?");
    expect(reply.text).toContain("Web Push");
    expect(reply.href).toBe("/hledani");
  });

  it("neznámý produkt pošle do vyhledávání", () => {
    const reply = answerSetrikAssistant("ovesné mléko barista");
    expect(reply.href).toContain("/hledani?q=");
    expect(reply.linkLabel).toBe("Hledat na Šetříku");
  });
});
