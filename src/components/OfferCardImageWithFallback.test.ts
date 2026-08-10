import { describe, expect, it } from "vitest";
import {
  nextOfferImageSource,
  normalizeOfferImageSource,
} from "./OfferCardImageWithFallback";

describe("OfferCardImageWithFallback", () => {
  it("po chybě primárního obrázku přejde na ilustrační fallback", () => {
    expect(
      nextOfferImageSource(
        "https://cdn.example.test/product.jpg",
        "https://cdn.example.test/product.jpg",
        "https://storage.example.test/maslo.png",
      ),
    ).toBe("https://storage.example.test/maslo.png");
  });

  it("po chybě fallbacku přejde na stabilní placeholder", () => {
    expect(
      nextOfferImageSource(
        "https://storage.example.test/maslo.png",
        "https://cdn.example.test/product.jpg",
        "https://storage.example.test/maslo.png",
      ),
    ).toBeNull();
  });

  it("po chybě jediného obrázku přejde na stabilní placeholder", () => {
    expect(
      nextOfferImageSource(
        "https://cdn.example.test/product.jpg",
        "https://cdn.example.test/product.jpg",
        null,
      ),
    ).toBeNull();
  });

  it("povolí jen lokální cestu nebo HTTPS URL bez přihlašovacích údajů", () => {
    expect(normalizeOfferImageSource("/images/product.webp")).toBe(
      "/images/product.webp",
    );
    expect(
      normalizeOfferImageSource("https://storage.example.test/product.webp"),
    ).toBe("https://storage.example.test/product.webp");
    expect(normalizeOfferImageSource("http://example.test/product.webp")).toBeNull();
    expect(normalizeOfferImageSource("javascript:alert(1)")).toBeNull();
    expect(normalizeOfferImageSource("//example.test/product.webp")).toBeNull();
    expect(
      normalizeOfferImageSource("https://user:secret@example.test/product.webp"),
    ).toBeNull();
  });
});
