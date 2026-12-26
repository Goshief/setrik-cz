import { offerCategoryIllustration } from "@/lib/offerCategoryIllustration";
import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import {
  AKCE_PAGE_SIZE,
  AKCE_SORTS,
  buildAkceAliasTarget,
  buildAkceHref,
  filterAndPaginateAkceOffers,
  parseAkceFilters,
  parseAkceSort,
  prepareAkcePublicOffers,
  type AkceFilters,
} from "@/lib/akceOffersPage";

function offer(
  id: number,
  overrides: Partial<OfferRow> = {},
): OfferRow {
  return {
    id: String(id),
    store_id: id % 2 === 0 ? "albert" : "lidl",
    extracted_name: `Máslo ${id} 250 g`,
    normalized_name: `máslo ${id}`,
    price_total: 20 + id,
    price_standard: 40 + id,
    price_with_loyalty_card: id % 3 === 0 ? 18 + id : null,
    has_loyalty_card_price: id % 3 === 0,
    promo_type: id % 3 === 0 ? "loyalty_card" : "sale_price",
    brand: id % 2 === 0 ? "Albert" : "Pilos",
    category: id % 2 === 0 ? "Mléčné výrobky" : "Pečivo",
    pack_qty: 0.25,
    pack_unit: "kg",
    pack_unit_qty: 0.25,
    valid_from: "2026-07-01",
    valid_to: id % 5 === 0 ? "2026-07-27" : "2026-07-31",
    unit_price_value: (20 + id) * 4,
    unit_price_unit: "CZK/kg",
    review_status: "published",
    review_reason: null,
    ...overrides,
  };
}

function filters(overrides: Partial<AkceFilters> = {}): AkceFilters {
  return {
    q: "",
    store: "",
    category: "",
    validity: "",
    promo: "",
    loyaltyOnly: false,
    minPrice: null,
    maxPrice: null,
    sort: "recommended",
    page: 1,
    ...overrides,
  };
}

describe("akce offers page", () => {
  it("stránkuje po 24 se stabilním pořadím a bez duplicit", () => {
    const rows = Array.from({ length: 50 }, (_, index) => offer(index + 1));
    const first = filterAndPaginateAkceOffers(
      rows,
      filters({ sort: "price_asc", page: 1 }),
      "2026-07-27",
    );
    const second = filterAndPaginateAkceOffers(
      rows,
      filters({ sort: "price_asc", page: 2 }),
      "2026-07-27",
    );
    const third = filterAndPaginateAkceOffers(
      rows,
      filters({ sort: "price_asc", page: 3 }),
      "2026-07-27",
    );

    expect(first.pageSize).toBe(AKCE_PAGE_SIZE);
    expect(first.total).toBe(50);
    expect(first.totalPages).toBe(3);
    expect(first.offers).toHaveLength(24);
    expect(second.offers).toHaveLength(24);
    expect(third.offers).toHaveLength(2);
    const ids = [...first.offers, ...second.offers, ...third.offers].map(
      (row) => row.id,
    );
    expect(new Set(ids).size).toBe(50);
    expect(ids).toEqual(rows.map((row) => row.id));
  });

  it("aplikuje vyhledávání bez diakritiky a doložené filtry", () => {
    const rows = [
      offer(1),
      offer(2, {
        extracted_name: "Čokoláda mléčná 100 g",
        normalized_name: "čokoláda mléčná",
        price_total: 29.9,
        category: "Sladkosti",
        store_id: "albert",
        promo_type: "loyalty_card",
        has_loyalty_card_price: true,
        price_with_loyalty_card: 24.9,
      }),
      offer(3),
    ];
    const result = filterAndPaginateAkceOffers(
      rows,
      filters({
        q: "cokolada",
        store: "albert",
        category: "trvanlive",
        promo: "loyalty_card",
        loyaltyOnly: true,
        minPrice: 20,
        maxPrice: 30,
      }),
      "2026-07-27",
    );

    expect(result.offers.map((row) => row.id)).toEqual(["2"]);
    expect(result.facets.stores).toEqual([
      { value: "albert", label: "Albert" },
      { value: "lidl", label: "Lidl" },
    ]);
    expect(result.facets.categories).toEqual(
      expect.arrayContaining([
        { value: "pekarna_cukrarna", label: "Pekárna a cukrárna" },
        { value: "trvanlive", label: "Trvanlivé potraviny" },
      ]),
    );
  });

  it.each([
    ["přesný název", "Minerální voda", ["1", "2"]],
    ["část názvu", "minerál", ["1", "2"]],
    ["velká písmena", "MINERÁLNÍ VODA", ["1", "2"]],
    ["bez diakritiky", "mineralni voda", ["1", "2"]],
    ["mezery před a za dotazem", "  Minerální voda  ", ["1", "2"]],
  ])(
    "normalizuje hledání: %s",
    (_scenario, query, expectedIds) => {
      const rows = [
        offer(1, {
          extracted_name: "Minerální voda 1,5 l",
          normalized_name: "mineralni voda 1,5 l",
        }),
        offer(2, {
          extracted_name: "Minerální voda jemně perlivá 1,5 l",
          normalized_name: "mineralni voda jemne perliva 1,5 l",
        }),
        offer(3, {
          extracted_name: "Pramenitá voda 1,5 l",
          normalized_name: "pramenita voda 1,5 l",
        }),
      ];

      const result = filterAndPaginateAkceOffers(
        rows,
        filters({ q: query }),
        "2026-07-27",
      );
      const ids = result.offers.map((row) => row.id);

      expect(ids).toEqual(expectedIds);
      expect(new Set(ids).size).toBe(ids.length);
    },
  );

  it("prázdný dotaz obnoví výchozí seznam a neexistující dotaz vrátí prázdný výsledek", () => {
    const rows = [offer(1), offer(2), offer(3)];
    const empty = filterAndPaginateAkceOffers(
      rows,
      filters({ q: "   " }),
      "2026-07-27",
    );
    const missing = filterAndPaginateAkceOffers(
      rows,
      filters({ q: "produkt-ktery-urcite-neexistuje" }),
      "2026-07-27",
    );

    expect(empty.total).toBe(3);
    expect(empty.offers).toHaveLength(3);
    expect(missing.total).toBe(0);
    expect(missing.offers).toEqual([]);
  });

  it("filtruje obchod a kategorii samostatně i jako logický průnik", () => {
    const rows = [
      offer(1, { store_id: "albert", category: "Mléčné výrobky" }),
      offer(2, { store_id: "albert", category: "Pečivo" }),
      offer(3, { store_id: "lidl", category: "Mléčné výrobky" }),
      offer(4, { store_id: "lidl", category: "Pečivo" }),
    ];

    const store = filterAndPaginateAkceOffers(
      rows,
      filters({ store: "albert" }),
      "2026-07-27",
    );
    const category = filterAndPaginateAkceOffers(
      rows,
      filters({ category: "mlecne_chlazene" }),
      "2026-07-27",
    );
    const intersection = filterAndPaginateAkceOffers(
      rows,
      filters({ store: "albert", category: "mlecne_chlazene" }),
      "2026-07-27",
    );

    expect(store.offers.map((row) => row.id).sort()).toEqual(["1", "2"]);
    expect(category.offers.map((row) => row.id).sort()).toEqual(["1", "3"]);
    expect(intersection.offers.map((row) => row.id)).toEqual(["1"]);
  });

  it("aplikuje promo, klubovou cenu a cenové meze jako průnik", () => {
    const rows = [
      offer(1, {
        promo_type: "loyalty_card",
        has_loyalty_card_price: true,
        price_with_loyalty_card: 25,
        price_total: 30,
      }),
      offer(2, {
        promo_type: "loyalty_card",
        has_loyalty_card_price: true,
        price_with_loyalty_card: 15,
        price_total: 19,
      }),
      offer(3, {
        promo_type: "sale_price",
        has_loyalty_card_price: false,
        price_with_loyalty_card: null,
        price_total: 25,
      }),
    ];

    const result = filterAndPaginateAkceOffers(
      rows,
      filters({
        promo: "loyalty_card",
        loyaltyOnly: true,
        minPrice: 20,
        maxPrice: 30,
      }),
      "2026-07-27",
    );

    expect(result.offers.map((row) => row.id)).toEqual(["1"]);
  });

  it("cenové minimum a maximum fungují i samostatně včetně hranic", () => {
    const rows = [
      offer(1, { price_total: 10, price_standard: null }),
      offer(2, { price_total: 20, price_standard: null }),
      offer(3, { price_total: 30, price_standard: null }),
    ];

    const minimum = filterAndPaginateAkceOffers(
      rows,
      filters({ minPrice: 20, sort: "price_asc" }),
      "2026-07-27",
    );
    const maximum = filterAndPaginateAkceOffers(
      rows,
      filters({ maxPrice: 20, sort: "price_asc" }),
      "2026-07-27",
    );

    expect(minimum.offers.map((row) => row.id)).toEqual(["2", "3"]);
    expect(maximum.offers.map((row) => row.id)).toEqual(["1", "2"]);
  });

  it("nepublikuje blokovanou nebo kriticky anomální cenu a klubový filtr vyžaduje platnou cenu", () => {
    const result = filterAndPaginateAkceOffers(
      [
        offer(1),
        offer(2, { price_public_blocked: true }),
        offer(3, {
          price_anomaly_flag: true,
          price_anomaly_severity: "critical",
        }),
        offer(4, {
          has_loyalty_card_price: true,
          price_with_loyalty_card: null,
        }),
        offer(5, {
          has_loyalty_card_price: true,
          price_with_loyalty_card: 19.9,
        }),
      ],
      filters({ loyaltyOnly: true }),
      "2026-07-27",
    );

    expect(result.offers.map((row) => row.id)).toEqual(["5"]);
    expect(result.total).toBe(1);
    expect(result.facets.stores).toEqual([
      { value: "albert", label: "Albert" },
      { value: "lidl", label: "Lidl" },
    ]);
  });

  it("chybějící cenu vyřadí a chybějící název či obchod zobrazí bezpečným fallbackem", () => {
    const missingIdentity = offer(6, {
      extracted_name: null,
      normalized_name: null,
      store_id: null,
    });
    const result = filterAndPaginateAkceOffers(
      [
        missingIdentity,
        offer(7, {
          price_total: null,
          price_standard: null,
          price_after_sale: null,
          price_with_loyalty_card: null,
        }),
      ],
      filters(),
      "2026-07-27",
    );

    expect(result.offers.map((row) => row.id)).toEqual(["6"]);
    const card = mapOfferRowToProductCard(
      result.offers[0]!,
      0,
      "2026-07-27",
    );
    expect(card).toMatchObject({
      name: "Bez názvu",
      store: "–",
      currentPrice: 24,
      detailPath: "/nabidky/bez-nazvu-250-g-6",
    });
  });

  it("před stránkováním odstraní interní, expirované a nepublikované řádky", () => {
    const prepared = prepareAkcePublicOffers(
      [
        offer(1),
        offer(2, { extracted_name: "E2E interní nabídka" }),
        offer(3, {
          valid_from: "2026-06-01",
          valid_to: "2026-06-30",
        }),
        offer(4, { review_status: "review" }),
      ],
      "2026-07-27",
      "legacy",
    );

    expect(prepared.offers.map((row) => row.id)).toEqual(["1"]);
  });

  it("includes genuine upcoming leaflet offers with original dates and filters current and future separately", () => {
    const today = "2026-07-27";
    const upcoming = { valid_from: "2026-07-28", valid_to: "2026-08-03" };
    const rows = [
      offer(1),
      offer(2, upcoming),
      offer(3, { ...upcoming, price_public_blocked: true }),
      offer(4, { ...upcoming, review_status: "review" }),
      offer(5, { ...upcoming, valid_to: "2026-07-26" }),
      offer(6, { ...upcoming, extracted_name: "PARKSIDE Vrtačka", normalized_name: "PARKSIDE Vrtačka", source_type: "leaflet", leaflet_id: "verified-edition" }),
      offer(7, { ...upcoming, extracted_name: "PARKSIDE Nářadí", normalized_name: "PARKSIDE Nářadí" }),
      offer(8, { valid_from: "2026-06-01", valid_to: "2026-06-30" }),
    ];
    const prepared = prepareAkcePublicOffers(rows, today, "legacy");
    const result = filterAndPaginateAkceOffers(prepared.offers, filters(), today);
    expect(result.offers.map(row => row.id).sort()).toEqual(["1", "2", "6"]);
    expect(prepared.dataAsOfYmd).toBe("2026-07-01");
    expect(filterAndPaginateAkceOffers(prepared.offers, filters({ validity: "active" }), today).offers.map(row => row.id)).toEqual(["1"]);
    expect(filterAndPaginateAkceOffers(prepared.offers, filters({ validity: "future" }), today).offers.map(row => row.id).sort()).toEqual(["2", "6"]);
    expect(filterAndPaginateAkceOffers(prepared.offers, filters({ validity: "ends_soon" }), today).offers.map(row => row.id)).toEqual(["1"]);
    const card = mapOfferRowToProductCard(rows[1]!, 0, today);
    expect(card.status).toBe("wait");
    expect(parseAkceFilters({ validity: "future" }).validity).toBe("future");
    expect(buildAkceHref(filters({ validity: "active" }))).toContain("validity=active");
  });

  it("keeps a current card price and a distinct future flyer price", () => {
    const rows = [
      offer(1, { extracted_name: "Máslo", normalized_name: "Máslo", promo_type: "loyalty_card" }),
      offer(3, { extracted_name: "Máslo", normalized_name: "Máslo", promo_type: "flyer", valid_from: "2026-07-28", valid_to: "2026-08-03" }),
    ];
    const prepared = prepareAkcePublicOffers(rows, "2026-07-27", "legacy");
    expect(prepared.offers.map(row => row.id).sort()).toEqual(["1", "3"]);
  });

  it("filtruje končící nabídky a řadí jednotkovou cenu s ID tie-breakerem", () => {
    const rows = [
      offer(1, {
        price_total: 25,
        unit_price_value: 100,
        valid_to: "2026-07-27",
      }),
      offer(2, {
        price_total: 25,
        unit_price_value: 100,
        valid_to: "2026-07-27",
      }),
      offer(3, { unit_price_value: 90, valid_to: "2026-07-28" }),
    ];
    const today = filterAndPaginateAkceOffers(
      rows,
      filters({ validity: "ends_today", sort: "unit_price_asc" }),
      "2026-07-27",
    );
    const soon = filterAndPaginateAkceOffers(
      rows,
      filters({ validity: "ends_soon", sort: "valid_to_asc" }),
      "2026-07-27",
    );

    expect(today.offers.map((row) => row.id)).toEqual(["2", "1"]);
    expect(soon.offers.map((row) => row.id)).toEqual(["2", "1", "3"]);
  });

  it("zachová filtry v URL, ale změna filtru bez page začne na první stránce", () => {
    const selected = filters({
      q: "máslo",
      store: "albert",
      loyaltyOnly: true,
      minPrice: 10,
      maxPrice: 50,
      sort: "price_asc",
      page: 3,
    });

    expect(buildAkceHref(selected)).toBe(
      "/akce?q=m%C3%A1slo&store=albert&loyalty=1&min=10&max=50&sort=price_asc&page=3",
    );
    expect(buildAkceHref(selected, 1)).not.toContain("page=");
    expect(parseAkceSort("neplatne")).toBe("recommended");
    expect(parseAkceFilters({ q: " máslo ", store: "albert", loyalty: "1", page: "3" })).toEqual(
      expect.objectContaining({
        q: "máslo",
        store: "albert",
        loyaltyOnly: true,
        page: 3,
        sort: "recommended",
      }),
    );
  });

  it("převede staré /hledani odkazy na jediný feed nebo canonical detail", () => {
    expect(
      buildAkceAliasTarget({
        q: "máslo",
        sort: "savings_desc",
        card: "loyalty",
        timing: "soon",
      }),
    ).toBe(
      "/akce?q=m%C3%A1slo&sort=savings_desc&loyalty=1&validity=ends_soon",
    );
    expect(
      buildAkceAliasTarget({
        nabidka: "maslo-250-g-albert-330",
      }),
    ).toBe("/nabidky/maslo-250-g-albert-330");
  });
});

describe("akce sorting regressions", () => {
  it("exposes only the sorting options implemented by the page", () => {
    expect(AKCE_SORTS).toEqual([
      "recommended",
      "savings_desc",
      "price_asc",
      "unit_price_asc",
      "valid_to_asc",
      "store_asc",
    ]);
    expect(AKCE_SORTS).not.toContain("price_desc");
    expect(AKCE_SORTS).not.toContain("name_asc");
  });

  it("sorts Czech prices numerically and resolves equal prices stably", () => {
    const row = (id: number, price: number) =>
      offer(id, {
        price_total: price,
        price_standard: null,
        has_loyalty_card_price: false,
        price_with_loyalty_card: null,
        promo_type: "sale_price",
      });
    const result = filterAndPaginateAkceOffers(
      [row(1, 10), row(2, 2.9), row(3, 10), row(4, 100)],
      filters({ sort: "price_asc" }),
      "2026-07-27",
    );

    expect(result.offers.map((item) => item.id)).toEqual(["2", "3", "1", "4"]);
  });

  it("sorts savings descending and resolves equal savings stably", () => {
    const rows = [
      offer(1, {
        price_total: 50,
        price_standard: 100,
        has_loyalty_card_price: false,
        price_with_loyalty_card: null,
      }),
      offer(2, {
        price_total: 40,
        price_standard: 90,
        has_loyalty_card_price: false,
        price_with_loyalty_card: null,
      }),
      offer(3, {
        price_total: 70,
        price_standard: 100,
        has_loyalty_card_price: false,
        price_with_loyalty_card: null,
      }),
    ];
    const result = filterAndPaginateAkceOffers(
      rows,
      filters({ sort: "savings_desc" }),
      "2026-07-27",
    );

    expect(result.offers.map((item) => item.id)).toEqual(["2", "1", "3"]);
  });

  it("places missing unit prices and validity dates last without crashing", () => {
    const rows = [
      offer(1, {
        price_total: 2.5,
        price_standard: null,
        unit_price_value: 10,
        valid_to: "2026-07-28",
      }),
      offer(2, {
        price_total: 1.25,
        price_standard: null,
        unit_price_value: 5,
        valid_to: "2026-07-28",
      }),
      offer(3, {
        unit_price_value: null,
        unit_price_unit: null,
        pack_qty: null,
        pack_unit: null,
        pack_unit_qty: null,
        valid_to: null,
      }),
      offer(4, {
        unit_price_value: null,
        unit_price_unit: null,
        pack_qty: null,
        pack_unit: null,
        pack_unit_qty: null,
        valid_to: null,
      }),
    ];
    const byUnit = filterAndPaginateAkceOffers(
      rows,
      filters({ sort: "unit_price_asc" }),
      "2026-07-27",
    );
    const byValidity = filterAndPaginateAkceOffers(
      rows,
      filters({ sort: "valid_to_asc" }),
      "2026-07-27",
    );

    expect(byUnit.offers.map((item) => item.id)).toEqual(["2", "1", "4", "3"]);
    expect(byValidity.offers.map((item) => item.id)).toEqual(["2", "1", "4", "3"]);
  });

  it("sorts stores safely and keeps equal or missing store values stable", () => {
    const result = filterAndPaginateAkceOffers(
      [
        offer(1, { store_id: "albert" }),
        offer(2, { store_id: "albert" }),
        offer(3, { store_id: null }),
        offer(4, { store_id: null }),
      ],
      filters({ sort: "store_asc" }),
      "2026-07-27",
    );
    const ids = result.offers.map((item) => item.id);

    expect(ids.filter((id) => id === "1" || id === "2")).toEqual(["2", "1"]);
    expect(ids.filter((id) => id === "3" || id === "4")).toEqual(["4", "3"]);
  });

  it("keeps search and filters active while applying sorting", () => {
    const rows = [
      offer(1, {
        extracted_name: "Máslo 250 g",
        normalized_name: "maslo 250 g",
        store_id: "albert",
        category: "Mléčné výrobky",
        price_total: 30,
        price_standard: null,
      }),
      offer(2, {
        extracted_name: "Máslové sušenky",
        normalized_name: "maslove susenky",
        store_id: "albert",
        category: "Mléčné výrobky",
        price_total: 20,
        price_standard: null,
      }),
      offer(4, {
        extracted_name: "Máslo 125 g",
        normalized_name: "maslo 125 g",
        store_id: "albert",
        category: "Mléčné výrobky",
        price_total: 20,
        price_standard: null,
      }),
      offer(3, {
        extracted_name: "Máslo 250 g",
        normalized_name: "maslo 250 g",
        store_id: "lidl",
        category: "Mléčné výrobky",
        price_total: 10,
        price_standard: null,
      }),
    ];
    const selected = filters({
      q: "maslo",
      store: "albert",
      category: "mlecne_chlazene",
      minPrice: 15,
      maxPrice: 35,
      sort: "price_asc",
    });
    const result = filterAndPaginateAkceOffers(
      rows,
      selected,
      "2026-07-27",
    );
    const href = buildAkceHref(selected);

    expect(result.offers.map((item) => item.id)).toEqual(["4", "1"]);
    const biscuits = filterAndPaginateAkceOffers(
      rows, { ...selected, category: "trvanlive" }, "2026-07-27",
    );
    expect(biscuits.offers.map((item) => item.id)).toEqual(["2"]);
    expect(href).toContain(
      "q=maslo&store=albert&category=mlecne_chlazene",
    );
    expect(href).toContain("min=15&max=35&sort=price_asc");
  });
});

it("hides hardware before pagination and prioritizes groceries on Akce",()=>{
  const rows=["PARKSIDE vrtačka","SILVERCREST Pánev","Prací gel","Mini štola","ICEPEAK Bunda"].map((name,i)=>offer(i+1,{extracted_name:name,normalized_name:name,category:i===2?"Drogerie":null}));
  const result=filterAndPaginateAkceOffers(rows,filters({sort:"recommended"}),"2026-07-12");
  expect(result.offers.map(r=>r.extracted_name)).toEqual(["Mini štola","Prací gel"]);
  expect(offerCategoryIllustration(rows[3])).toBe("/category-images/stola.webp");
  expect(offerCategoryIllustration(rows[0])).toBeNull();
});
