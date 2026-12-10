import { describe, expect, it } from "vitest";
import { priceAlertNotification } from "./priceAlertNotification";

describe("priceAlertNotification", () => {
  it("shows the product image, store, reached price, validity and demo label", () => {
    const banner = priceAlertNotification({
      productName: "Banán – ukázka, fiktivní cena",
      currentPrice: 10,
      targetPrice: 11,
      storeName: "Lidl",
      imageUrl: "/banana.png",
      validTo: "2026-12-16",
    });
    expect(banner.title.replace(/\s/g, " ")).toBe("Banán v Lidlu za 10 Kč");
    expect(banner.options.icon).toBe("/banana.png");
    expect(banner.options.body).toContain("Platí do");
    expect(banner.options.body).toContain("Ukázková nabídka");
  });
});
