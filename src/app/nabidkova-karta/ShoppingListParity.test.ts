import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function appSource(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("shopping list approved HTML parity", () => {
  it("keeps the full-width six-column desktop contract", () => {
    const client = appSource("./ShoppingListClient.tsx");
    const css = appSource("./ShoppingListClient.module.css");

    expect(client).toContain('data-testid="shopping-list-exact-shell"');
    expect(client).toContain("<span>Produkt</span><span>Obchod</span><span>Akční nabídka</span>");
    expect(client).toContain("<span>Množství</span><span>Celkem</span>");
    expect(client).toContain('id="shopping-list-add"');
    expect(client).toContain("＋ Přidat položku");
    expect(client).toContain("⇩ Exportovat (CSV)");
    expect(client).toContain("Smazat vše");

    expect(css).toContain("width:min(1580px, calc(100% - 56px))");
    expect(css).toContain("grid-template-columns:minmax(360px,1.45fr) 190px minmax(460px,1.55fr) 150px 130px 56px");
    expect(css).toContain("transform:translateY(-3px) scale(1.012)");
  });

  it("keeps unmatched rows useful instead of leaving blank columns", () => {
    const client = appSource("./ShoppingListClient.tsx");
    const css = appSource("./ShoppingListClient.module.css");

    expect(client).toContain("Nabídka nenalezena");
    expect(client).toContain("Najít nabídku");
    expect(client).toContain("Bez aktivní akce");
    expect(client).toContain("Šetřík zatím nenašel bezpečně odpovídající aktivní nabídku.");
    expect(css).toContain(".mockRows .promoPriceEmpty");
  });

  it("keeps substitution controls compact and out of the main six-column layout", () => {
    const client = appSource("./ShoppingListClient.tsx");
    const css = appSource("./ShoppingListClient.module.css");

    expect(client).toContain('aria-label="Jaké alternativy smí Šetřík použít?"');
    expect(client).toContain(">Alternativy</summary>");
    expect(client).toContain('data-testid="substitution-policy"');
    expect(css).toContain(".mockRows .matchPolicy[open]");
    expect(css).toContain("position: absolute");
  });

  it("has explicit mobile layout and non-overlapping floating CTAs", () => {
    const css = appSource("./ShoppingListClient.module.css");
    const pwa = appSource("../../components/PwaInstall.module.css");
    const assistant = appSource("../../components/SetrikAssistant.module.css");

    expect(css).toContain("@media (max-width: 680px)");
    expect(css).toContain(".mockTitleActions");
    expect(css).toContain("grid-template-columns: 1fr 1fr");
    expect(css).toContain("@media (max-width: 420px)");

    expect(pwa).toContain("bottom: 78px");
    expect(pwa).toContain("bottom: 68px");
    expect(assistant).toContain("bottom: 18px");
    expect(assistant).toContain("bottom: 12px");
  });
});
