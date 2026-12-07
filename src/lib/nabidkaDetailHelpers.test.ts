import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OfferRow } from "./offerDisplay";
import { mapOfferRowToProductCard } from "./mapOfferToProductCard";
import { buildEsterkaSaysBullets, premiumQuoteForOffer } from "./nabidkaDetailHelpers";
import { NABIDKA_DETAIL_PAGE } from "@/app/homeCopy";

const offer = {
  id: "1", extracted_name: "Mléko", price_total: 25, price_standard: 30,
  store_id: "lidl", valid_from: "2026-09-01", valid_to: "2026-10-31", review_status: "published",
} as OfferRow;
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-10-02T10:00:00Z")); });
afterEach(() => vi.useRealTimers());

describe("Esterka factual offer copy", () => {
  it("describes the current documented price instead of inventing a historical threshold", () => {
    const card = mapOfferRowToProductCard(offer, 0, "2026-10-02");
    const bullets = buildEsterkaSaysBullets(offer, card);
    expect(bullets[0]).toBe("Aktuální doložená cena je 25 Kč.");
    expect(bullets.join(" ")).not.toMatch(/Kupuj|Srovnej|pod 25|nevyplatí spěchat/);
    expect(premiumQuoteForOffer(offer)).toContain("Cena uvedená u této nabídky je 25 Kč");
    expect(premiumQuoteForOffer(offer)).not.toMatch(/opakuje|hranice|Kupuj/);
  });

  it("preserves decimal prices in bullets and the factual premium quote", () => {
    const decimalOffer = { ...offer, price_total: 25.9 };
    const card = mapOfferRowToProductCard(decimalOffer, 0, "2026-10-02");
    expect(buildEsterkaSaysBullets(decimalOffer, card)[0]).toBe("Aktuální doložená cena je 25,9 Kč.");
    expect(premiumQuoteForOffer(decimalOffer)).toContain("je 25,9 Kč");
    expect(premiumQuoteForOffer({ ...offer, has_loyalty_card_price: true, price_with_loyalty_card: 19.9 })).toContain("je 19,9 Kč");
  });

  it("uses factual comparison labels for offers", () => {
    expect(NABIDKA_DETAIL_PAGE.badgeWait).toBe("Cena k porovnání");
    expect(NABIDKA_DETAIL_PAGE.badgeBuy).toBe("Aktuální akční cena");
  });
});
