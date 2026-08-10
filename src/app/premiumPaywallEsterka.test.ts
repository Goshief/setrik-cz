import { describe, it, expect } from "vitest";
import {
  HOME_EDUKACE,
  PREMIUM_PAYWALL_ESTERKA,
  PREMIUM_PAYWALL_ESTERKA_CTR_C,
  PREMIUM_PAYWALL_ESTERKA_CTR_V,
  PREMIUM_PRICING_P,
} from "./homeCopy";

describe("Premium paywall — Esterka (A–G + CTR)", () => {
  it("checklist — princip, umístění, struktura, timing, zákazy, hack, shrnutí", () => {
    const P = PREMIUM_PAYWALL_ESTERKA;
    const S = P.structure;

    expect(P.principleA.wrongExample.toLowerCase()).toContain("kup");
    expect(P.principleA.rightExample.toLowerCase()).toContain("rozdíl");
    expect(P.placementB.moments).toHaveLength(3);
    expect(P.placementB.notAsFirstScreen).toBe(true);

    expect(S.header.sub.toLowerCase()).toContain("orientační");
    expect(S.header.sub.toLowerCase()).toContain("základě");
    expect(S.valueMain.bullets.join(" ").toLowerCase()).toContain("orientační");
    expect(S.valueMain.bullets.join(" ").toLowerCase()).toContain("databáz");

    expect(S.teaser.blurredSample.toLowerCase()).toContain("databáz");
    expect(S.cta.alwaysOfferNo).toBe(true);
    expect(S.cta.secondary.toLowerCase()).toContain("bez");

    expect(S.trust.lines.join(" ").toLowerCase()).toContain("orientační");
    expect(S.trust.lines.join(" ").toLowerCase()).toContain("garanc");

    expect(P.timingE).toHaveLength(3);
    expect(P.neverF.join(" ").toLowerCase()).toContain("paywall");
    expect(P.neverF.join(" ").toLowerCase()).toContain("ai");

    expect(P.hackG.freeSample).toContain("počkat");
    expect(P.hackG.premiumUnlock.toLowerCase()).toContain("datech");
    expect(P.hackG.premiumUnlock.toLowerCase()).toContain("opakuj");

    expect(P.hackG.freeSample).toBe(PREMIUM_PRICING_P.p3Teaser.free);
    expect(P.hackG.premiumUnlock).toBe(PREMIUM_PRICING_P.p3Teaser.premium);

    expect(P.summary.mustBe).toHaveLength(4);
    expect(P.summary.pitch.toLowerCase()).toContain("klid");

    expect(P.goal.outcomes).toHaveLength(3);
    expect(P.goal.constraints).toHaveLength(3);
  });

  it("PREMIUM_PAYWALL_ESTERKA_CTR_C — odvozeno ze struktury", () => {
    const S = PREMIUM_PAYWALL_ESTERKA.structure;
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_C.header).toEqual([
      S.header.title,
      S.header.sub,
    ]);
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_C.value[0]).toBe(S.valueMain.headline);
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_C.value).toHaveLength(5);
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_C.teaser[0]).toBe(
      `„${S.teaser.blurredSample}“`,
    );
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_C.teaser[1]).toBe(
      `🔒 ${S.teaser.lockCta}`,
    );
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_C.price).toEqual([
      S.price.line,
      S.price.sub,
    ]);
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_C.cta).toEqual([
      S.cta.primary,
      S.cta.secondary,
    ]);
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_C.disclaimer).toEqual([
      ...S.trust.lines,
    ]);
  });

  it("PREMIUM_PAYWALL_ESTERKA_CTR_V — + edukace z domů", () => {
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_V.edukaceParagraphs).toEqual([
      HOME_EDUKACE.p1,
      HOME_EDUKACE.p2,
    ]);
    expect(PREMIUM_PAYWALL_ESTERKA_CTR_V.header).toEqual(
      PREMIUM_PAYWALL_ESTERKA_CTR_C.header,
    );
  });
});
