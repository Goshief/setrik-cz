import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomepagePriceAlerts, shouldShowHomepagePriceAlerts } from "./PriceAlertBell";

describe("HomepagePriceAlerts", () => {
  it("lists multiple offers in one panel and keeps dismissal separate from marking read", () => {
    const alerts = ["Banán", "Mléko"].map((name, id) => ({
      id, offer_id: 997 + id, observed_price: 10 + id, target_price: 15,
      store_id: "lidl", image_url: null, valid_to: null, read_at: null,
      price_watches: { product_name: name },
    }));
    const html = renderToStaticMarkup(createElement(HomepagePriceAlerts, {
      alerts, marking: false, onDismiss: () => {}, onOpenOffer: () => {}, onMarkRead: () => {},
    }));
    expect(html).toContain("Banán");
    expect(html).toContain("Mléko");
    expect(html).toContain("Skrýt upozornění");
    expect(html).toContain("Označit zobrazená jako přečtená");
  });
});

describe("homepage alert dismissal", () => {
  it("stays hidden for the saved dismissal after reopening and shows a newer alert", () => {
    const restoredDismissal = Number("12");
    expect(shouldShowHomepagePriceAlerts("/", 12, restoredDismissal)).toBe(false);
    expect(shouldShowHomepagePriceAlerts("/", 11, restoredDismissal)).toBe(false);
    expect(shouldShowHomepagePriceAlerts("/", 13, restoredDismissal)).toBe(true);
    expect(shouldShowHomepagePriceAlerts("/akce", 13, restoredDismissal)).toBe(false);
  });
});
