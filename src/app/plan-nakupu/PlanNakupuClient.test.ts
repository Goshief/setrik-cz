import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { PlanNakupuClient } from "./PlanNakupuClient";

const state = vi.hoisted(() => ({
  entries: [] as ShoppingListEntry[],
}));

vi.mock("@/hooks/useShoppingList", () => ({
  useShoppingList: () => ({ entries: state.entries }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

function entry(offerId: string, label: string): ShoppingListEntry {
  return {
    listKey: `p:${offerId}`,
    type: "product",
    label,
    offerId,
    quantity: 1,
  };
}

function offer(
  id: string,
  name: string,
  storeId = "lidl",
): OfferRow {
  return {
    id,
    store_id: storeId,
    extracted_name: name,
    normalized_name: name.toLocaleLowerCase("cs-CZ"),
    price_total: 29.9,
    price_standard: 39.9,
    brand: null,
    category: "Test",
    unit_price_value: null,
    unit_price_unit: null,
    valid_from: "2026-07-01",
    valid_to: "2099-07-31",
    review_status: "published",
    review_reason: null,
  };
}

describe("PlanNakupuClient", () => {
  beforeEach(() => {
    state.entries = [];
  });

  it("u prázdného seznamu nevykreslí prázdné podrobnosti ani variantní CTA", () => {
    const html = renderToStaticMarkup(
      createElement(PlanNakupuClient, { offers: [] }),
    );

    expect(html).toContain("Jak chceš nakoupit?");
    expect(html).toContain("Nákupní seznam je prázdný");
    expect(html).not.toContain("<details");
    expect(html).not.toContain("Vybrat tuto variantu");
  });

  it("neúplný košík ukáže pokrytí, ale nevydává mezisoučet za celkovou cenu nebo úsporu", () => {
    state.entries = [
      entry("1", "Mléko"),
      entry("missing", "Velmi dlouhý český název položky bez dostupné nabídky"),
    ];

    const html = renderToStaticMarkup(
      createElement(PlanNakupuClient, {
        offers: [offer("1", "Mléko polotučné 1 l")],
      }),
    );

    expect(html).toContain("Pokryto 1 z 2 položek");
    expect(html).toContain("Varianta nepokrývá celý seznam.");
    expect(html).toContain("1 z 2");
    expect(html).toContain("Celkovou cenu ani úsporu nelze spočítat.");
    expect(html).toContain("Nelze určit");
    expect(html).not.toContain("Doložená úspora");
  });

  it("u úplné varianty zobrazí konkrétní dlouhý název, obchod, cenu a doporučení z výpočtu", () => {
    const longName =
      "Extra dlouhý český název celozrnného kváskového chleba s dýňovými semínky";
    state.entries = [entry("1", longName)];

    const html = renderToStaticMarkup(
      createElement(PlanNakupuClient, {
        offers: [offer("1", longName)],
      }),
    );

    expect(html).toContain(longName);
    expect(html).toContain("Lidl");
    expect(html).toContain("29,9");
    expect(html).toContain("<strong>Termín:</strong> Dnes");
    expect(html).toContain("Košík podle počtu obchodů");
    expect(html).toContain("Maximálně 1 obchod");
    expect(html).toContain("Maximálně 2 obchody");
    expect(html).toContain("Nad vaším limitem");
    expect(html).toContain("Doporučeno Šetříkem");
    expect(html).toContain("Aktuální limit");
    expect(html).toContain("Povolit a přepočítat");
    expect(html).toContain("Připravujeme");
    expect(html.match(/Vybrat tuto variantu/g)).toHaveLength(1);
  });

  it("nevydává variantu nad uloženým limitem za dostupnou", () => {
    state.entries = [entry("1", "Mléko")];

    const html = renderToStaticMarkup(
      createElement(PlanNakupuClient, {
        offers: [offer("1", "Mléko polotučné 1 l")],
      }),
    );

    expect(html).toContain("Varianta překračuje váš limit 2 obchodů.");
    expect(html.match(/Nad vaším limitem/g)).toHaveLength(1);
  });
});
