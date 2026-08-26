import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { computeShoppingPlan } from "@/lib/shoppingPlan";
import { selectStoreBranchesForPreferences } from "@/lib/storeBranches";

const TODAY = "2026-07-29";

function entry(
  offerId: string,
  label: string,
  quantity = 1,
): ShoppingListEntry {
  return {
    listKey: `p:${offerId}`,
    type: "product",
    label,
    offerId,
    quantity,
  };
}

function offer(
  id: string,
  storeId: string,
  price: number,
  overrides: Partial<OfferRow> = {},
): OfferRow {
  return {
    id,
    store_id: storeId,
    extracted_name: `Položka ${id}`,
    normalized_name: `polozka ${id}`,
    price_total: price,
    price_standard: price + 10,
    brand: null,
    category: "Test",
    unit_price_value: null,
    unit_price_unit: null,
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    review_status: "published",
    review_reason: null,
    ...overrides,
  };
}

function comparableProduct(
  family: string,
  name: string,
): Partial<OfferRow> {
  return {
    extracted_name: `${name} 1 l`,
    normalized_name: `${name.toLocaleLowerCase("cs-CZ")} 1 l`,
    product_family_key: family,
    pack_unit: "l",
    pack_unit_qty: 1,
    unit_base: "ml",
    unit_base_qty: 1000,
  };
}

describe("computeShoppingPlan", () => {
  it("spočítá úplnou dnešní variantu", () => {
    const plan = computeShoppingPlan(
      [entry("1", "Mléko", 2), entry("2", "Chléb")],
      [offer("1", "lidl", 30), offer("2", "albert", 40)],
      TODAY,
    );
    expect(plan.variants.find((variant) => variant.id === "today")).toMatchObject({
      complete: true,
      totalKc: 100,
    });
  });

  it("nevytvoří celkovou cenu z neúplného košíku", () => {
    const plan = computeShoppingPlan(
      [entry("1", "Mléko"), entry("missing", "Chléb")],
      [offer("1", "lidl", 30)],
      TODAY,
    );
    expect(plan.variants.find((variant) => variant.id === "today")).toMatchObject({
      complete: false,
      totalKc: null,
      documentedSubtotalKc: 30,
    });
  });

  it("zpřístupní budoucí data jen variantě Počkat", () => {
    const plan = computeShoppingPlan(
      [entry("3", "Jogurt")],
      [
        offer("3", "kaufland", 22, {
          valid_from: "2026-08-02",
          valid_to: "2026-08-08",
        }),
      ],
      TODAY,
    );
    expect(plan.variants.find((variant) => variant.id === "wait")).toMatchObject({
      available: true,
      complete: true,
      totalKc: 22,
    });
  });

  it("respektuje maxStores=1 a nepřidá druhý obchod", () => {
    const plan = computeShoppingPlan(
      [entry("1", "Mléko"), entry("2", "Chléb")],
      [offer("1", "lidl", 30), offer("2", "albert", 40)],
      TODAY,
      { maxStores: 1 },
    );
    const today = plan.variants.find((variant) => variant.id === "today");
    expect(today?.storeNames).toHaveLength(1);
    expect(today?.complete).toBe(false);
    expect(
      plan.variants.find((variant) => variant.id === "split")?.available,
    ).toBe(false);
  });

  it("globálně vybere úplný košík v jednom obchodě místo levnější neúplné kombinace", () => {
    const milk = comparableProduct("milk|1l", "Mléko");
    const bread = comparableProduct("bread|1l", "Chléb");
    const plan = computeShoppingPlan(
      [entry("1", "Mléko"), entry("2", "Chléb")],
      [
        offer("1", "lidl", 30, milk),
        offer("2", "albert", 20, bread),
        offer("3", "lidl", 25, bread),
      ],
      TODAY,
      { maxStores: 1 },
    );
    const today = plan.variants.find((variant) => variant.id === "today");
    expect(today).toMatchObject({
      complete: true,
      storeNames: ["Lidl"],
      totalKc: 55,
    });
    expect(today?.items.map((item) => item.listKey)).toEqual(["p:1", "p:2"]);
  });

  it("odfiltruje obchody mimo povolený geografický výběr", () => {
    const product = comparableProduct("milk|1l", "Mléko");
    const plan = computeShoppingPlan(
      [entry("1", "Mléko")],
      [
        offer("1", "lidl", 20, product),
        offer("2", "albert", 10, product),
      ],
      TODAY,
      { allowedStoreIds: ["lidl"] },
    );
    expect(
      plan.variants.find((variant) => variant.id === "today")?.items[0],
    ).toMatchObject({ storeName: "Lidl", unitPriceKc: 20 });
  });

  it("propojí GPS radius, povolené store_id a limit obchodů end-to-end", () => {
    const selection = selectStoreBranchesForPreferences(
      [
        {
          id: 1,
          retailer_id: "lidl",
          branch_name: "Lidl Vyškov",
          address_line: "Brněnská 471/11",
          city: "Vyškov",
          postal_code: "68201",
          latitude: 49.27417,
          longitude: 16.99199,
          is_active: true,
        },
        {
          id: 2,
          retailer_id: "albert",
          branch_name: "Albert Brno",
          address_line: "Brno",
          city: "Brno",
          postal_code: "60200",
          latitude: 49.1951,
          longitude: 16.6068,
          is_active: true,
        },
      ],
      {
        city: "",
        postcode: "",
        latitude: 49.2775,
        longitude: 16.9989,
        radiusKm: 3,
      },
    );
    const product = comparableProduct("milk|1l", "Mléko");
    const plan = computeShoppingPlan(
      [entry("1", "Mléko")],
      [
        offer("1", "lidl", 20, product),
        offer("2", "albert", 10, product),
      ],
      TODAY,
      {
        maxStores: 1,
        allowedStoreIds: selection.allowedStoreIds,
      },
    );

    expect(selection.allowedStoreIds).toEqual(["lidl"]);
    expect(
      plan.variants.find((variant) => variant.id === "today")?.items[0],
    ).toMatchObject({ storeName: "Lidl", unitPriceKc: 20 });
  });

  it("porovná varianty pro jeden, dva a tři obchody a respektuje preference", () => {
    const milk = comparableProduct("milk|1l", "Mléko");
    const bread = comparableProduct("bread|1l", "Chléb");
    const plan = computeShoppingPlan(
      [entry("1", "Mléko"), entry("2", "Chléb")],
      [
        offer("1", "lidl", 30, milk),
        offer("2", "lidl", 40, bread),
        offer("3", "albert", 20, milk),
        offer("4", "kaufland", 25, bread),
      ],
      TODAY,
      {
        maxStores: 2,
        storeDistancesKm: { lidl: 0.7, albert: 1.1, kaufland: 0.8 },
      },
    );

    expect(plan.storeLimitVariants).toHaveLength(3);
    expect(plan.storeLimitVariants[0]).toMatchObject({
      maxStores: 1,
      complete: true,
      totalKc: 70,
      stopCount: 1,
      distanceKm: 0.7,
    });
    expect(plan.storeLimitVariants[1]).toMatchObject({
      maxStores: 2,
      complete: true,
      totalKc: 45,
      stopCount: 2,
      distanceKm: 1.9,
    });
    expect(plan.storeLimitVariants[2]).toMatchObject({
      maxStores: 3,
      withinPreference: false,
      complete: false,
      totalKc: null,
    });
    expect(plan.recommendedStoreLimit).toBe(2);
    expect(plan.possibleSavingsKc).toBe(25);
  });

  it("při stejné ceně deterministicky vybere bližší řetězec", () => {
    const product = comparableProduct("milk|1l", "Mléko");
    const plan = computeShoppingPlan(
      [entry("1", "Mléko")],
      [
        offer("1", "lidl", 20, product),
        offer("2", "albert", 20, product),
      ],
      TODAY,
      {
        maxStores: 1,
        storeDistancesKm: { lidl: 2.5, albert: 0.6 },
      },
    );

    expect(plan.storeLimitVariants[0]).toMatchObject({
      complete: true,
      storeNames: ["Albert"],
      distanceKm: 0.6,
    });
  });

  it("nepovažuje podobný název bez shodné identity a balení za alternativu", () => {
    const plan = computeShoppingPlan(
      [entry("1", "Mléko")],
      [
        offer("1", "lidl", 20),
        offer("2", "albert", 10, {
          extracted_name: "Mléčný nápoj 1 l",
          normalized_name: "mlecny napoj 1 l",
        }),
      ],
      TODAY,
      { allowedStoreIds: ["albert"] },
    );
    expect(
      plan.variants.find((variant) => variant.id === "today")?.complete,
    ).toBe(false);
  });

  it("nepoužije levnější jinou značku bez výslovného povolení", () => {
    const madeta = offer("madeta", "albert", 59.9, {
      extracted_name: "Madeta Jihočeské máslo 250 g",
      normalized_name: "madeta jihoceske maslo",
      product_family_key: "madeta|jihoceske maslo",
      comparable_group_key: "maslo|g",
      brand: "Madeta",
      category: "Mléčné a chlazené",
      pack_unit: "g",
      pack_unit_qty: 250,
      unit_base: "g",
      unit_base_qty: 250,
    });
    const privateLabel = offer("private", "lidl", 39.9, {
      extracted_name: "Pilos máslo 250 g",
      normalized_name: "pilos maslo",
      product_family_key: "pilos|maslo",
      comparable_group_key: "maslo|g",
      brand: "Pilos",
      category: "Mléčné a chlazené",
      pack_unit: "g",
      pack_unit_qty: 250,
      unit_base: "g",
      unit_base_qty: 250,
    });

    const plan = computeShoppingPlan(
      [entry("madeta", "Madeta máslo")],
      [madeta, privateLabel],
      TODAY,
    );

    expect(plan.variants.find((variant) => variant.id === "today")?.items[0])
      .toMatchObject({ storeId: "albert", unitPriceKc: 59.9 });
  });

  it("respektuje substituční pravidlo uložené přímo u položky", () => {
    const madeta = offer("madeta", "albert", 59.9, {
      extracted_name: "Madeta Jihočeské máslo 250 g",
      normalized_name: "madeta jihoceske maslo",
      product_family_key: "madeta|jihoceske maslo",
      comparable_group_key: "maslo|g",
      brand: "Madeta",
      category: "Mléčné a chlazené",
      pack_unit: "g",
      pack_unit_qty: 250,
      unit_base: "g",
      unit_base_qty: 250,
    });
    const privateLabel = offer("private", "lidl", 39.9, {
      extracted_name: "Pilos máslo 250 g",
      normalized_name: "pilos maslo",
      product_family_key: "pilos|maslo",
      comparable_group_key: "maslo|g",
      brand: "Pilos",
      category: "Mléčné a chlazené",
      pack_unit: "g",
      pack_unit_qty: 250,
      unit_base: "g",
      unit_base_qty: 250,
    });
    const selected = {
      ...entry("madeta", "Madeta máslo"),
      matchMode: "substitute" as const,
      allowDifferentBrand: true,
      allowDifferentPackage: false,
    };

    const plan = computeShoppingPlan([selected], [madeta, privateLabel], TODAY);

    expect(plan.variants.find((variant) => variant.id === "today")?.items[0])
      .toMatchObject({ storeId: "lidl", unitPriceKc: 39.9 });
  });

  it("použije jinou značku až po explicitním povolení substituce", () => {
    const madeta = offer("madeta", "albert", 59.9, {
      extracted_name: "Madeta Jihočeské máslo 250 g",
      normalized_name: "madeta jihoceske maslo",
      product_family_key: "madeta|jihoceske maslo",
      comparable_group_key: "maslo|g",
      brand: "Madeta",
      category: "Mléčné a chlazené",
      pack_unit: "g",
      pack_unit_qty: 250,
      unit_base: "g",
      unit_base_qty: 250,
    });
    const privateLabel = offer("private", "lidl", 39.9, {
      extracted_name: "Pilos máslo 250 g",
      normalized_name: "pilos maslo",
      product_family_key: "pilos|maslo",
      comparable_group_key: "maslo|g",
      brand: "Pilos",
      category: "Mléčné a chlazené",
      pack_unit: "g",
      pack_unit_qty: 250,
      unit_base: "g",
      unit_base_qty: 250,
    });

    const plan = computeShoppingPlan(
      [entry("madeta", "Madeta máslo")],
      [madeta, privateLabel],
      TODAY,
      {
        matchPolicy: {
          mode: "substitute",
          allowDifferentBrand: true,
          allowDifferentPackage: false,
        },
      },
    );

    expect(plan.variants.find((variant) => variant.id === "today")?.items[0])
      .toMatchObject({ storeId: "lidl", unitPriceKc: 39.9 });
  });

});
