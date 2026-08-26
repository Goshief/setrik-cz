import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("Plán nákupu routes", () => {
  it("stará URL používá permanentní redirect na novou kanonickou route", () => {
    const legacy = source("./moznosti-reseni/page.tsx");
    const config = readFileSync(
      new URL("../../next.config.ts", import.meta.url),
      "utf8",
    );
    expect(legacy).toContain(
      'import { permanentRedirect } from "next/navigation"',
    );
    expect(legacy).toContain('permanentRedirect("/plan-nakupu")');
    expect(config).toContain('source: "/moznosti-reseni"');
    expect(config).toContain('destination: "/plan-nakupu"');
    expect(config).toContain("permanent: true");
  });

  it("nová route má požadovaný canonical, metadata a skutečný klient", () => {
    const page = source("./plan-nakupu/page.tsx");
    expect(page).toContain('const PATH = "/plan-nakupu"');
    expect(page).toContain('export const dynamic = "force-dynamic"');
    expect(page).toContain('title: "Plán nákupu | Šetřík"');
    expect(page).toContain("alternates: { canonical: PATH }");
    expect(page).toContain("<PlanNakupuClient offers={offers} />");
  });

  it("klient obsahuje požadovaný nadpis, úvod a pravdivě deaktivované CTA", () => {
    const client = source("./plan-nakupu/PlanNakupuClient.tsx");
    expect(client).toContain("<h1>Jak chceš nakoupit?</h1>");
    expect(client).toContain(
      "Porovnali jsme tvůj seznam a našli nejlepší způsoby, jak ho nakoupit.",
    );
    expect(client.match(/Vybrat tuto variantu/g)).toHaveLength(1);
    expect(client).toContain("<span>Připravujeme</span>");
    expect(client).not.toContain("?plan=");
    expect(client).not.toContain("vždy optimální");
    expect(client).not.toContain("Vyzkoušet Premium");
  });

  it("vykreslí podrobnosti jen pro variantu se skutečnými položkami", () => {
    const client = source("./plan-nakupu/PlanNakupuClient.tsx");
    expect(client).toMatch(/variant\.items\.length\s*\?\s*<details/);
    expect(client).not.toContain("detailItemsEmpty");
  });
});
