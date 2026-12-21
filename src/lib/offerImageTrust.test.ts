import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  offerImageFallbackUrl,
  resolveOfferImageDecision,
} from "@/lib/offerImageTrust";

function offer(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "362",
    store_id: "albert",
    extracted_name: "Kuřecí šunka 100 g",
    normalized_name: "Kuřecí šunka",
    price_total: 19.9,
    brand: "Albert",
    category: "Maso a uzeniny",
    unit_price_value: 199,
    unit_price_unit: "CZK/kg",
    review_status: "approved",
    review_reason: null,
    ...overrides,
  };
}

describe("resolveOfferImageDecision", () => {
  it("nabídne ověřený storage obrázek pro bílý jogurt", () => {
    const row = offer({ id: "430", extracted_name: "Jogurt Bílý 3 %", normalized_name: "jogurt bily 3", product_family_key: "jogurt-bily", category: "Mléčné výrobky", image_url: null });
    const decision = resolveOfferImageDecision(row);
    expect(decision).toMatchObject({ displayUrl: null, confidence: "product_type", source: "inferred_product_type" });
    expect(decision.candidateUrl).toContain("/bily_jogurt.webp");
    expect(offerImageFallbackUrl(decision, row)).toContain("/bily_jogurt.webp");
  });

  it("povolí produktově specifický a explicitně schválený storage asset", () => {
    const row = offer({
      approved_image_key: "albert-kureci-sunka-362.jpg",
    });
    const decision = resolveOfferImageDecision(row);

    expect(decision).toMatchObject({
      confidence: "exact",
      source: "approved_product_asset",
    });
    expect(decision.displayUrl).toContain(
      "/storage/v1/object/public/product-types/albert-kureci-sunka-362.jpg",
    );
    expect(offerImageFallbackUrl(decision, row)).toContain(
      "sunka.webp",
    );
  });

  it("nezamění odvozený obecný typ kuřecí maso za fotografii kuřecí šunky", () => {
    const decision = resolveOfferImageDecision(offer());

    expect(decision).toMatchObject({
      displayUrl: null,
      confidence: "product_type",
      source: "inferred_product_type",
    });
    expect(decision.candidateUrl).toContain("sunka.webp");
    expect(offerImageFallbackUrl(decision)).toContain("sunka.webp");
  });

  it("nepřiřadí obrázek másla nebo brambor pouze podle přídavného jména", () => {
    const croissant = resolveOfferImageDecision(
      offer({
        extracted_name: "Croissant máslový 65 g",
        normalized_name: "croissant maslovy 65 g",
        brand: null,
      }),
    );
    const chips = resolveOfferImageDecision(
      offer({
        extracted_name: "Bramborové chipsy 150 g",
        normalized_name: "bramborove chipsy 150 g",
        brand: null,
      }),
    );

    expect(croissant).toMatchObject({
      displayUrl: null,
      candidateUrl: null,
      confidence: "missing",
    });
    expect(chips).toMatchObject({
      displayUrl: null,
      confidence: "product_type",
      source: "inferred_product_type",
    });
    expect(chips.candidateUrl).toContain("chipsy.webp");
  });

  it("zobrazí explicitně schválený obecný produktový typ jako veřejnou ilustraci", () => {
    const decision = resolveOfferImageDecision(
      offer({ approved_image_key: "sunka.png" }),
    );

    expect(decision).toMatchObject({
      confidence: "product_type",
      source: "approved_product_type",
    });
    expect(decision.displayUrl).toContain(
      "/storage/v1/object/public/product-types/sunka.webp",
    );
  });

  it.each(["banan", "jablko", "mandarinka", "maslo", "mleko", "Croissant"])(
    "upřednostní existující WebP i u schválené přímé PNG URL: %s",
    (name) => {
      const prefix = "https://storage.example.test/storage/v1/object/public/product-types/";
      const decision = resolveOfferImageDecision(
        offer({ approved_image_key: `${name}.png`, image_url: `${prefix}${name}.png` }),
      );
      expect(decision.displayUrl).toBe(`${prefix}${name}.webp`);
      expect(decision.candidateUrl).toBe(decision.displayUrl);
    },
  );

  it("nepřepisuje přímé PNG odkazy na neověřené vlastní assety", () => {
    const url = "https://storage.example.test/storage/v1/object/public/product-types/brand-123.png";
    const decision = resolveOfferImageDecision(
      offer({ approved_image_key: "brand-123.png", image_url: url }),
    );
    expect(decision.displayUrl).toBe(url);
  });

  it("ponechá zdrojový ořez a kandidáta jen jako auditní kandidáty", () => {
    const leaflet = resolveOfferImageDecision(
      offer({ image_url: "https://cdn.example.test/offer-362.jpg" }),
    );
    const candidate = resolveOfferImageDecision(
      offer({ candidate_image_url: "https://cdn.example.test/candidate.jpg" }),
    );

    expect(leaflet).toMatchObject({
      displayUrl: null,
      candidateUrl: "https://cdn.example.test/offer-362.jpg",
      confidence: "probable",
      source: "leaflet_crop",
    });
    expect(candidate).toMatchObject({
      displayUrl: null,
      candidateUrl: "https://cdn.example.test/candidate.jpg",
      confidence: "probable",
      source: "candidate_asset",
    });
    expect(offerImageFallbackUrl(leaflet)).toBeNull();
    expect(offerImageFallbackUrl(candidate)).toBeNull();
  });

  it("povolí produktově specifický admin asset jen s explicitním schválením", () => {
    const approved = resolveOfferImageDecision(
      offer({
        image_key: "albert-kureci-sunka-362.webp",
        image_admin_approved: true,
      }),
    );
    const unapproved = resolveOfferImageDecision(
      offer({ image_key: "albert-kureci-sunka-362.webp" }),
    );

    expect(approved).toMatchObject({
      confidence: "exact",
      source: "admin_approved_asset",
    });
    expect(approved.displayUrl).toContain("albert-kureci-sunka-362.webp");
    expect(unapproved).toMatchObject({
      displayUrl: null,
      confidence: "probable",
      source: "legacy_asset",
    });
  });

  it("upřednostní přesný admin asset před starým obecným approved klíčem", () => {
    const decision = resolveOfferImageDecision(
      offer({
        approved_image_key: "sunka.png",
        image_key: "albert-kureci-sunka-362.webp",
        image_admin_approved: true,
      }),
    );

    expect(decision).toMatchObject({
      confidence: "exact",
      source: "admin_approved_asset",
    });
    expect(decision.displayUrl).toContain("albert-kureci-sunka-362.webp");
  });

  it("rozliší kategorii, nedůvěryhodný klíč a úplně chybějící obrázek", () => {
    expect(
      resolveOfferImageDecision(
        offer({
          image_key: "kureci_maso",
          display_image_source_type: "category",
        }),
      ),
    ).toMatchObject({
      displayUrl: null,
      confidence: "category",
      source: "category_fallback",
    });

    expect(
      resolveOfferImageDecision(offer({ approved_image_key: "placeholder" })),
    ).toMatchObject({
      displayUrl: null,
      confidence: "untrusted",
      source: "approved_product_asset",
    });

    expect(
      resolveOfferImageDecision(
        offer({
          extracted_name: "Neznámý výrobek",
          normalized_name: "Neznámý výrobek",
          brand: null,
          category: null,
        }),
      ),
    ).toMatchObject({
      displayUrl: null,
      candidateUrl: null,
      confidence: "missing",
      source: "none",
    });
  });

  it("image_url zůstává jen kandidát, nikoli displayUrl", () => {
    const decision = resolveOfferImageDecision(
      offer({ image_url: "https://cdn.example.test/own-crop.jpg" }),
    );
    expect(decision.displayUrl).toBeNull();
    expect(decision.candidateUrl).toBe(
      "https://cdn.example.test/own-crop.jpg",
    );
    expect(decision.source).toBe("leaflet_crop");
  });

  it("sestaví displayUrl ze schváleného klíče i bez přípony / s prefixem bucketu", () => {
    const bare = resolveOfferImageDecision(
      offer({ approved_image_key: "albert-kureci-sunka-362" }),
    );
    const prefixed = resolveOfferImageDecision(
      offer({
        approved_image_key: "product-types/lidl-banany-1-kg-42.jpg",
      }),
    );

    expect(bare).toMatchObject({
      confidence: "exact",
      source: "approved_product_asset",
    });
    expect(bare.displayUrl).toContain("albert-kureci-sunka-362.png");
    expect(prefixed.displayUrl).toContain("lidl-banany-1-kg-42.jpg");
  });

  it("image_shadow_disabled zakáže admin image_key, vlastní approved_image_key nechá", () => {
    const blockedAdmin = resolveOfferImageDecision(
      offer({
        image_key: "albert-kureci-sunka-362.webp",
        image_admin_approved: true,
        image_shadow_disabled: true,
      }),
    );
    const ownApproved = resolveOfferImageDecision(
      offer({
        approved_image_key: "albert-kureci-sunka-362.jpg",
        image_key: "other-admin-asset.webp",
        image_admin_approved: true,
        image_shadow_disabled: true,
      }),
    );

    expect(blockedAdmin.displayUrl).toBeNull();
    expect(blockedAdmin).toMatchObject({
      confidence: "probable",
      source: "legacy_asset",
    });
    expect(ownApproved.displayUrl).toContain("albert-kureci-sunka-362.jpg");
    expect(ownApproved.source).toBe("approved_product_asset");
  });

  // SKIP donor: shadow_donor_product_id / shadow_donor_asset_id /
  // donor_image_quality_status nejsou ve schématu repo (loadOfferDetail.test
  // je zakazuje v select) — žádný donor join ani inventovaná pole.
  it("stejný schválený klíč dá stejnou storage URL u více nabídek", () => {
    const key = "kaufland-banany-1-kg-107.jpg";
    const a = resolveOfferImageDecision(
      offer({ id: "107", approved_image_key: key }),
    );
    const b = resolveOfferImageDecision(
      offer({ id: "108", approved_image_key: key }),
    );

    expect(a.displayUrl).toBeTruthy();
    expect(a.displayUrl).toBe(b.displayUrl);
    expect(a.displayUrl).toContain(key);
  });

  it("použije stejnou ilustraci produktového typu banány napříč obchody", () => {
    const offers = ["globus", "penny", "kaufland"].map((store_id) =>
      offer({
        store_id,
        extracted_name: "Banány",
        normalized_name: "banany",
        product_family_key: "banany",
        category: "Ovoce a zelenina",
      }),
    );
    const decisions = offers.map(resolveOfferImageDecision);

    for (const decision of decisions) {
      expect(decision).toMatchObject({
        displayUrl: null,
        confidence: "product_type",
        source: "inferred_product_type",
      });
      expect(decision.candidateUrl).toContain("banan.webp");
    }
    expect(
      offerImageFallbackUrl(decisions[0]!, offers[0]!),
    ).toContain("banan.webp");
  });

  it("neplatný nebo chybějící klíč nechá displayUrl null", () => {
    expect(
      resolveOfferImageDecision(offer({ approved_image_key: ".." })),
    ).toMatchObject({ displayUrl: null, confidence: "untrusted" });
    expect(
      resolveOfferImageDecision(offer({ approved_image_key: null })),
    ).toMatchObject({ displayUrl: null });
    expect(
      resolveOfferImageDecision(
        offer({
          approved_image_key: "https://evil.example/x.jpg",
        }),
      ),
    ).toMatchObject({ displayUrl: null, confidence: "untrusted" });
  });
});
