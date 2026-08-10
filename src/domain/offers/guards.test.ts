import { describe, expect, it } from "vitest";
import {
  guardUserFacingOffer,
  isOfferExpiredOnDate,
  isOfferFutureOnDate,
} from "./guards";
import type { OfferRow } from "@/lib/offerDisplay";

function row(p: Partial<OfferRow>): OfferRow {
  return {
    id: "1",
    store_id: "lidl",
    extracted_name: "Test",
    normalized_name: null,
    price_total: 10,
    brand: null,
    category: null,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: "published",
    review_reason: null,
    ...p,
  };
}

describe("guards", () => {
  it("blocks expired offers", () => {
    const o = row({
      valid_from: "2025-01-01",
      valid_to: "2025-01-10",
    });
    expect(isOfferExpiredOnDate(o, "2025-02-01")).toBe(true);
    expect(guardUserFacingOffer(o, "2025-02-01", "legacy").ok).toBe(false);
  });

  it("allows current window", () => {
    const o = row({
      valid_from: "2025-03-01",
      valid_to: "2025-12-31",
    });
    expect(guardUserFacingOffer(o, "2025-03-15", "legacy").ok).toBe(true);
  });

  it("považuje první i poslední kalendářní den za platný", () => {
    const o = row({
      valid_from: "2025-03-15",
      valid_to: "2025-03-20",
    });
    expect(guardUserFacingOffer(o, "2025-03-15", "legacy")).toEqual({
      ok: true,
    });
    expect(guardUserFacingOffer(o, "2025-03-20", "legacy")).toEqual({
      ok: true,
    });
    expect(guardUserFacingOffer(o, "2025-03-21", "legacy")).toEqual({
      ok: false,
      reason: "expired",
    });
  });

  it("odmítne chybějící nebo obrácený interval", () => {
    expect(
      guardUserFacingOffer(
        row({ valid_from: null, valid_to: "2025-03-20" }),
        "2025-03-15",
        "legacy",
      ),
    ).toEqual({ ok: false, reason: "invalid_dates" });
    expect(
      guardUserFacingOffer(
        row({ valid_from: "2025-03-20", valid_to: "2025-03-19" }),
        "2025-03-20",
        "legacy",
      ),
    ).toEqual({ ok: false, reason: "invalid_dates" });
  });

  it("blocks future offers", () => {
    const o = row({ valid_from: "2025-04-01", valid_to: "2025-04-30" });
    expect(isOfferExpiredOnDate(o, "2025-03-15")).toBe(false);
    expect(isOfferFutureOnDate(o, "2025-03-15")).toBe(true);
    expect(guardUserFacingOffer(o, "2025-03-15", "legacy")).toEqual({
      ok: false,
      reason: "future",
    });
  });

  it.each([
    [{ extracted_name: null, normalized_name: null }, "invalid_identity"],
    [{ store_id: null }, "invalid_identity"],
    [{ price_total: null }, "invalid_price"],
  ])("blocks incomplete public offer %j", (patch, reason) => {
    const o = row({
      valid_from: "2025-03-01",
      valid_to: "2025-03-31",
      ...patch,
    });
    expect(guardUserFacingOffer(o, "2025-03-15", "legacy")).toEqual({
      ok: false,
      reason,
    });
  });

  it("accepts normalized name when extracted name is blank", () => {
    const o = row({
      extracted_name: "  ",
      normalized_name: "maslo",
      valid_from: "2025-03-01",
      valid_to: "2025-03-31",
    });
    expect(guardUserFacingOffer(o, "2025-03-15", "legacy")).toEqual({ ok: true });
  });
});
