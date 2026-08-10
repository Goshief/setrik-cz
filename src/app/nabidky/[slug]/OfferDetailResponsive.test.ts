import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("offer detail responsive contract", () => {
  it("přepne srovnávací řádky před tabletovou šířkou bez přetečení CTA", () => {
    const css = readFileSync(
      new URL("./page.module.css", import.meta.url),
      "utf8",
    );
    const tabletRule = css.slice(css.indexOf("@media (max-width: 820px)"));

    expect(tabletRule).toContain(
      "grid-template-columns: minmax(0, 1fr) auto",
    );
    expect(tabletRule).toContain("grid-column: 2");
    expect(tabletRule).toContain("grid-row: 2 / 4");
  });
});
