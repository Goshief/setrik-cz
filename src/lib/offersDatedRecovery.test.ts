import { describe, expect, it } from "vitest";
import { getDatedRecoveryOffers, getDatedRecoveryHomeOffers, OFFERS_SNAPSHOT_AS_OF } from "./offersDatedRecovery";
import { getDatedRecoveryLeaflets } from "./leafletsDatedRecovery";

describe("Dated public-catalog recovery", () => {
  it("displays only source-dated, still valid, public offers and no invented prices", () => {
    const offers = getDatedRecoveryOffers("2026-09-20");
    expect(OFFERS_SNAPSHOT_AS_OF).toBe("2026-09-20");
    expect(offers.length).toBeGreaterThan(20);
    for (const offer of offers) {
      expect(String(offer.valid_from).slice(0, 10) <= "2026-09-20").toBe(true);
      expect(String(offer.valid_to).slice(0, 10) >= "2026-09-20").toBe(true);
      expect(Number(offer.price_total)).toBeGreaterThan(0);
    }
    expect(getDatedRecoveryHomeOffers("2026-09-20").length).toBeGreaterThan(0);
    expect(getDatedRecoveryHomeOffers("2026-09-20").length).toBeLessThanOrEqual(40);
  });
  it("does not publish prices or leaflets after their source validity ends", () => {
    expect(getDatedRecoveryOffers("2026-10-11")).toHaveLength(0);
    expect(getDatedRecoveryLeaflets("2026-09-30")).toHaveLength(0);
  });
  it("renders dated valid leaflet metadata without a broken restricted-storage cover", () => {
    const leaflets = getDatedRecoveryLeaflets("2026-09-20");
    expect(leaflets.length).toBeGreaterThan(0);
    expect(leaflets.every((leaflet) => leaflet.coverHref == null)).toBe(true);
  });
});
