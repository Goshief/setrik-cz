import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AkceEmptyState,
  AkceErrorState,
} from "./AkcePageStates";
import AkceLoading from "./loading";

describe("/akce route states", () => {
  it("zobrazuje srozumitelný průběžný stav načítání", () => {
    const html = renderToStaticMarkup(createElement(AkceLoading));

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('data-testid="akce-loading-state"');
    expect(html).toContain("Všechny aktivní nabídky");
    expect(html).toContain("Načítáme nabídky");
  });

  it("rozlišuje prázdný výsledek od chyby a nabízí zrušení filtrů", () => {
    const html = renderToStaticMarkup(createElement(AkceEmptyState));

    expect(html).toContain('data-testid="akce-empty-state"');
    expect(html).toContain("Žádné odpovídající nabídky");
    expect(html).toContain('href="/akce"');
    expect(html).not.toContain('role="alert"');
  });

  it("při chybě datového zdroje zobrazí alert a bezpečný retry", () => {
    const html = renderToStaticMarkup(createElement(AkceErrorState));

    expect(html).toContain('role="alert"');
    expect(html).toContain('data-testid="akce-error-state"');
    expect(html).toContain("Nabídky se nepodařilo načíst");
    expect(html).toContain('href="/akce"');
    expect(html).not.toContain("Žádné odpovídající nabídky");
  });
});
