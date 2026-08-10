import { describe, it, expect } from "vitest";
import {
  PREMIUM_PAYWALL_ESTERKA,
  PREMIUM_PRICING_P,
} from "./homeCopy";

describe("Premium pricing — P1–P8", () => {
  it("P1 hodnota, P2 triggery, P4 ceny, P5 trial, P6 CTA, P7 tón, P8 framing", () => {
    expect(PREMIUM_PRICING_P.p1ValueDefinition.toLowerCase()).toContain(
      "kontext",
    );
    expect(PREMIUM_PRICING_P.p1ValueDefinition.toLowerCase()).toContain(
      "vysvětlen",
    );

    expect(PREMIUM_PRICING_P.p2PaywallTriggers).toHaveLength(3);
    expect(PREMIUM_PRICING_P.p2PaywallTriggers.join(" ").toLowerCase()).toContain(
      "detail",
    );
    expect(PREMIUM_PRICING_P.p2PaywallTriggers.join(" ").toLowerCase()).toContain(
      "nabídkov",
    );
    expect(PREMIUM_PRICING_P.p2PaywallTriggers.join(" ").toLowerCase()).toContain(
      "scénář",
    );

    expect(PREMIUM_PRICING_P.p4PriceKc.launch).toBe(79);
    expect(PREMIUM_PRICING_P.p4PriceKc.testVariants).toEqual([59, 99]);

    expect(PREMIUM_PRICING_P.p5Trial.toLowerCase()).toContain("3");
    expect(PREMIUM_PRICING_P.p5Trial.toLowerCase()).toContain("zdarma");

    expect(PREMIUM_PRICING_P.p6Cta.forbidden).toContain("koupit");
    expect(PREMIUM_PRICING_P.p6Cta.primaryPattern.toLowerCase()).toContain(
      "získat",
    );
    expect(PREMIUM_PRICING_P.p6Cta.primaryPattern.toLowerCase()).toContain(
      "přístup",
    );

    const tone = PREMIUM_PRICING_P.p7Tone.join(" ").toLowerCase();
    expect(tone).toContain("orientační");
    expect(tone).toContain("databáz");
    expect(tone).toContain("garanc");

    expect(PREMIUM_PRICING_P.p8Framing.forbidden).toContain("ušetříš");
    expect(PREMIUM_PRICING_P.p8Framing.preferred.join(" ").toLowerCase()).toContain(
      "přehled",
    );
    expect(PREMIUM_PRICING_P.p8Framing.preferred.join(" ").toLowerCase()).toContain(
      "orientac",
    );
  });

  it("PREMIUM_PAYWALL sladění s P — cena 79, CTA bez koupit, hackG = P3", () => {
    const line = PREMIUM_PAYWALL_ESTERKA.structure.price.line;
    expect(line).toContain("79");
    expect(PREMIUM_PAYWALL_ESTERKA.structure.cta.primary.toLowerCase()).toContain(
      "získat",
    );
    expect(PREMIUM_PAYWALL_ESTERKA.structure.cta.primary.toLowerCase()).not.toContain(
      "koupit",
    );
    expect(PREMIUM_PAYWALL_ESTERKA.hackG.freeSample).toBe(
      PREMIUM_PRICING_P.p3Teaser.free,
    );
    expect(PREMIUM_PAYWALL_ESTERKA.hackG.premiumUnlock).toBe(
      PREMIUM_PRICING_P.p3Teaser.premium,
    );
  });
});
