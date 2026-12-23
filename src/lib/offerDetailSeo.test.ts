import { afterEach, describe, expect, it } from "vitest";
import {
  buildOfferDetailMetadata,
  buildOfferDetailStructuredData,
  offerDetailSiteOrigin,
  serializeJsonLd,
} from "@/lib/offerDetailSeo";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl == null) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
});

function viewModel(
  overrides: Partial<OfferDetailViewModel> = {},
): OfferDetailViewModel {
  const base = {
    identity: {
      offerId: "362",
      canonicalSlug: "kureci-sunka-100-g-albert-362",
      canonicalPath: "/nabidky/kureci-sunka-100-g-albert-362",
      storeId: "albert",
      storeName: "Albert",
      name: "Kuřecí šunka",
      packaging: "100 g",
      brand: "Albert",
      category: "Maso a uzeniny",
      imageUrl: "https://example.test/kureci-sunka.png",
      imageConfidence: "exact",
      imageSource: "approved_product_asset",
    },
    pricing: {
      mainPriceKc: 19.9,
      referencePriceKc: 28.9,
      savingsKc: 9,
      savingsPercent: 31,
      unitPriceKc: 199,
      unitLabel: "Kč / kg",
      loyaltyPriceKc: 18.51,
      promoLabel: "Zákaznická karta",
    },
    validity: {
      validFrom: "2026-05-08",
      validTo: "2026-07-31",
      endsToday: false,
      status: "active" as const,
    },
    trust: { sourceLabel: null, sourceUrl: null, updatedAt: null },
    shopping: {
      offer: { id: "362" },
      listKey: "p:362:albert:kuřecí šunka",
    },
    availability: {
      hasPriceHistory: false,
      canCompareSameProduct: false,
      hasTrustedSourceUrl: false,
    },
  } as OfferDetailViewModel;

  return { ...base, ...overrides };
}

describe("offer detail SEO", () => {
  it("vytvoří title, description, canonical a Open Graph metadata", () => {
    const metadata = buildOfferDetailMetadata(viewModel(), false);

    expect(metadata).toMatchObject({
      title: "Kuřecí šunka 100 g – Albert",
      description:
        "Letáková nabídka: Kuřecí šunka 100 g v obchodě Albert. Prohlédněte si cenu, platnost a podmínky nabídky.",
      alternates: {
        canonical: "/nabidky/kureci-sunka-100-g-albert-362",
      },
      openGraph: {
        type: "website",
        locale: "cs_CZ",
        url: "/nabidky/kureci-sunka-100-g-albert-362",
        title: "Kuřecí šunka 100 g – Albert",
        images: [
          {
            url: "https://example.test/kureci-sunka.png",
            alt: "Kuřecí šunka 100 g",
          },
        ],
      },
      robots: { index: true, follow: true },
    });
  });

  it("vytvoří canonical BreadcrumbList", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://setrik.example/base";
    const { breadcrumb } = buildOfferDetailStructuredData(viewModel());

    expect(breadcrumb).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Domů",
          item: "https://setrik.example/",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Akce dnes",
          item: "https://setrik.example/akce",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: "Kuřecí šunka 100 g",
          item:
            "https://setrik.example/nabidky/kureci-sunka-100-g-albert-362",
        },
      ],
    });
  });

  it("vloží Product a Offer pouze s veřejnou cenou a doloženými poli", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://setrik.example";
    const { product } = buildOfferDetailStructuredData(viewModel());

    expect(product).toEqual({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Kuřecí šunka",
      category: "Maso a uzeniny",
      image: ["https://example.test/kureci-sunka.png"],
      brand: { "@type": "Brand", name: "Albert" },
      offers: {
        "@type": "Offer",
        url:
          "https://setrik.example/nabidky/kureci-sunka-100-g-albert-362",
        price: "19.90",
        priceCurrency: "CZK",
        priceValidUntil: "2026-07-31",
      },
    });
    expect(JSON.stringify(product)).not.toContain("18.51");
    expect(JSON.stringify(product)).not.toContain("availability");
    expect(JSON.stringify(product)).not.toContain("aggregateRating");
    expect(JSON.stringify(product)).not.toContain("location");
  });

  it.each(["expired", "unknown"] as const)("nevloží cenu nabídky se stavem %s", (status) => {
    const vm = viewModel({ validity: { ...viewModel().validity, status } });
    expect(buildOfferDetailStructuredData(vm).product).not.toHaveProperty("offers");
  });

  it.each([NaN, Infinity, -1, 0])("nevloží neplatnou cenu %s", (mainPriceKc) => {
    const vm = viewModel({ pricing: { ...viewModel().pricing, mainPriceKc } });
    expect(buildOfferDetailStructuredData(vm).product).not.toHaveProperty("offers");
  });

  it("nevymýšlí obrázek, značku, cenu ani platnost", () => {
    const vm = viewModel({
      identity: {
        ...viewModel().identity,
        imageUrl: null,
        imageConfidence: "missing",
        imageSource: "none",
        brand: null,
      },
      pricing: {
        ...viewModel().pricing,
        mainPriceKc: null,
      },
      validity: {
        ...viewModel().validity,
        status: "expired",
      },
    });
    const metadata = buildOfferDetailMetadata(vm, true);
    const { product } = buildOfferDetailStructuredData(vm);

    expect(metadata.openGraph).not.toHaveProperty("images");
    expect(product).not.toHaveProperty("image");
    expect(product).not.toHaveProperty("brand");
    expect(product).not.toHaveProperty("offers");
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  it("nevloží obecný product-type obrázek do Open Graph ani Product JSON-LD", () => {
    const vm = viewModel({
      identity: {
        ...viewModel().identity,
        imageUrl:
          "https://example.supabase.co/storage/v1/object/public/product-types/kureci_maso.png",
        imageConfidence: "product_type",
        imageSource: "inferred_product_type",
      },
    });

    const metadata = buildOfferDetailMetadata(vm, false);
    const { product } = buildOfferDetailStructuredData(vm);

    expect(metadata.openGraph).not.toHaveProperty("images");
    expect(product).not.toHaveProperty("image");
  });

  it("má bezpečný lokální origin a escapuje JSON-LD", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "not a url";
    expect(offerDetailSiteOrigin()).toBe("http://localhost:3000");
    expect(serializeJsonLd({ name: "</script>" })).toBe(
      '{"name":"\\u003c/script>"}',
    );
  });
});
