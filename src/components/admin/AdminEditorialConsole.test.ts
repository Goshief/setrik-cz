import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ResolvedContentEntry } from "@/lib/content";
import type { OfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import {
  AdminEditorialConsole,
  clampFeedItemCount,
  getQueueEntityKey,
  getPersonaPreviewProducts,
  reorder,
  selectProductTokenFromQueueItem,
} from "./AdminEditorialConsole";

function makeProduct(overrides: Partial<OfferPresentationModel> = {}): OfferPresentationModel {
  return {
    id: "offer-1",
    entityKey: "family-key-1",
    title: "Mleko",
    store: "Tesco",
    detailHref: "/nabidka/offer-1",
    imageUrl: null,
    hideImage: false,
    altText: "Mleko",
    currentPrice: 24.9,
    originalPrice: 29.9,
    loyaltyPrice: null,
    salePrice: 24.9,
    hasComparableOriginal: true,
    hasCardPrice: false,
    priceLabel: "24,90 Kc",
    savings: 5,
    savingsPercent: 17,
    validFrom: "2026-04-20",
    validTo: "2026-04-25",
    promoBadge: "Akce",
    promoBadgeType: null,
    promoBadgeConfidence: null,
    promoBadgeSource: null,
    promoBadgeReasonCodes: [],
    cardHint: "",
    labels: {
      pricePrimaryLabel: "Cena",
      priceWithCardLabel: "S kartou",
      priceAfterSaleLabel: "Akcni cena",
      priceWithoutCardLabel: "Bez karty",
      imagePlaceholderLabel: "Bez obrazku",
      validUntilShortTemplate: "do {date}",
      validityUntilTemplate: "do {date}",
      validityFromTemplate: "od {date}",
      validityRangeTemplate: "{from} - {to}",
      badgeLoyaltyLabel: "S kartou",
      badgeSaleFallbackLabel: "Akce",
      badgeDefaultLabel: "Nabidka",
      savingsPrefixLabel: "Usetrite",
      priceMissingLabel: "Cena chybi",
      regularPricePrefixLabel: "Bezna cena",
      regularPriceMissingLabel: "Bezna cena chybi",
      loyaltyLineLabel: "Loyalty",
      unitPriceMissingLabel: "Jednotkova cena chybi",
      validityMissingLabel: "Platnost chybi",
    },
    unitPriceValue: null,
    unitPriceUnit: null,
    brandType: null,
    matchingExplanation: null,
    fieldMetadata: {},
    seoTitle: null,
    seoDescription: null,
    seoKeywords: [],
    searchKeywords: [],
    ...overrides,
  };
}

function makeContentEntry(): ResolvedContentEntry {
  return {
    contentKey: "feed.hero.title",
    value: "Hero",
    defaultValue: "Hero",
    draftValue: null,
    source: "fallback",
    seoTitle: null,
    seoDescription: null,
    seoKeywords: [],
    searchKeywords: [],
    updatedAt: null,
    publishedAt: null,
    hasDraft: false,
  };
}

describe("AdminEditorialConsole helpers", () => {
  it("clamps configured feed item count into allowed range", () => {
    expect(clampFeedItemCount(0)).toBe(1);
    expect(clampFeedItemCount(24)).toBe(24);
    expect(clampFeedItemCount(200)).toBe(100);
  });

  it("maps missing_image review item to the existing editor product", () => {
    const product = makeProduct();
    const token = `${product.entityKey ?? "no-entity"}::${product.id}::0`;
    const reviewItem = {
      queue_item_id: "44",
      queue_type: "missing_image",
      extracted_name: "Mleko",
      product_family_key: "family-key-1",
      comparable_group_key: null,
      detail: { reason: "No image" },
    };

    expect(getQueueEntityKey(reviewItem)).toBe("family-key-1");
    expect(
      selectProductTokenFromQueueItem([{ token, product }], reviewItem),
    ).toBe(token);
  });

  it("keeps the existing product edit box actions in the rendered editor", () => {
    const html = renderToStaticMarkup(
      createElement(AdminEditorialConsole, {
        contentEntries: [makeContentEntry()],
        products: [makeProduct()],
        reviewQueue: [
          {
            queue_item_id: "44",
            queue_type: "missing_image",
            extracted_name: "Mleko",
            product_family_key: "family-key-1",
            comparable_group_key: null,
            detail: { reason: "No image" },
          },
        ],
      }),
    );

    expect(html).toContain("Nazev produktu");
    expect(html).toContain("Prehled produktu");
    expect(html).toContain("Ceny a nabidka");
    expect(html).toContain("Merchandising a topovani");
    expect(html).toContain("Topovani plati pro obchod");
    expect(html).toContain("Platnost topovani od");
    expect(html).toContain("Ulozit produkt (draft)");
    expect(html).toContain("Ulozit produkt (override)");
    expect(html).toContain("Publikovat produkt");
  });

  it("renders missing image warning and homepage-like preview card", () => {
    const html = renderToStaticMarkup(
      createElement(AdminEditorialConsole, {
        contentEntries: [makeContentEntry()],
        products: [makeProduct({ imageUrl: null })],
        reviewQueue: [
          {
            queue_item_id: "44",
            queue_type: "missing_image",
            extracted_name: "Mleko",
            product_family_key: "family-key-1",
            comparable_group_key: null,
            detail: { reason: "No image" },
          },
        ],
      }),
    );

    expect(html).toContain("Obrazek chybi");
    expect(html).toContain("Nahled homepage karty");
    expect(html).toContain("Zobrazit technicke detaily");
  });

  it("filters persona preview and supports builder reorder", () => {
    const all = [
      makeProduct({ id: "1", entityKey: "family-1", title: "Mleko cerstve", savings: 8 }),
      makeProduct({ id: "2", entityKey: "family-2", title: "Syr eidam", savings: 12 }),
      makeProduct({ id: "3", entityKey: "family-3", title: "Cokolada", savings: 18 }),
      makeProduct({ id: "4", entityKey: "family-4", title: "Pecivo rustikalni", savings: 3 }),
      makeProduct({ id: "5", entityKey: "family-5", title: "Jogurt bily", savings: 11 }),
      makeProduct({ id: "6", entityKey: "family-6", title: "Maslo", savings: 15 }),
      makeProduct({ id: "7", entityKey: "family-7", title: "Mleko bez laktozy", savings: 6 }),
    ];

    expect(getPersonaPreviewProducts(all, "family").map((item) => item.title)).toEqual([
      "Mleko cerstve",
      "Syr eidam",
      "Pecivo rustikalni",
      "Mleko bez laktozy",
    ]);
    expect(getPersonaPreviewProducts(all, "budget").map((item) => item.title)).toEqual([
      "Syr eidam",
      "Cokolada",
      "Jogurt bily",
      "Maslo",
    ]);
    expect(getPersonaPreviewProducts(all, "all")).toHaveLength(7);
    expect(reorder(all, 2, 0).map((item) => item.id)).toEqual([
      "3",
      "1",
      "2",
      "4",
      "5",
      "6",
      "7",
    ]);
  });
});
