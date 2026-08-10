import { describe, expect, it } from "vitest";
import {
  normalizeDatabaseOfferId,
  parseImportId,
  parseOfferId,
  parseQuarantineOfferId,
  type ImportId,
  type OfferId,
  type QuarantineOfferId,
} from "./offerId";

const UUID = "123e4567-e89b-12d3-a456-426614174000";

describe("hybrid ID contract", () => {
  it("accepts a valid UUID as ImportId", () => {
    expect(parseImportId(UUID)).toBe(UUID);
    expect(parseImportId(UUID.toUpperCase())).toBe(UUID.toUpperCase());
  });

  it.each(["", "123", " 123e4567-e89b-12d3-a456-426614174000", "not-a-uuid"])(
    "rejects invalid ImportId %j",
    (value) => {
      expect(() => parseImportId(value)).toThrow(TypeError);
    },
  );

  it("preserves the maximum PostgreSQL BIGINT exactly as OfferId", () => {
    const maxBigint = "9223372036854775807";
    expect(parseOfferId(maxBigint)).toBe(maxBigint);
    expect(normalizeDatabaseOfferId(BigInt(maxBigint))).toBe(maxBigint);
  });

  it("rejects numeric public input and an unsafe numeric DB value", () => {
    expect(() => parseOfferId(42)).toThrow(TypeError);
    expect(() => parseQuarantineOfferId(42)).toThrow(TypeError);
    expect(() =>
      normalizeDatabaseOfferId(Number.MAX_SAFE_INTEGER + 1),
    ).toThrow(TypeError);
  });

  it.each([
    "",
    "0",
    "-1",
    "1.5",
    "1e3",
    "+1",
    " 1",
    "1 ",
    UUID,
  ])("rejects invalid OfferId %j", (value) => {
    expect(() => parseOfferId(value)).toThrow(TypeError);
  });

  it("applies the same runtime format but a distinct quarantine type", () => {
    expect(parseQuarantineOfferId("42")).toBe("42");
    expect(() => parseQuarantineOfferId(UUID)).toThrow(TypeError);
  });

  it("keeps ImportId, OfferId and QuarantineOfferId separate at compile time", () => {
    const importId: ImportId = parseImportId(UUID);
    const offerId: OfferId = parseOfferId("42");
    const quarantineId: QuarantineOfferId = parseQuarantineOfferId("42");
    const acceptOffer = (id: OfferId) => id;
    const acceptImport = (id: ImportId) => id;

    expect(acceptOffer(offerId)).toBe("42");
    expect(acceptImport(importId)).toBe(UUID);

    // @ts-expect-error ImportId nesmí být předán jako OfferId.
    acceptOffer(importId);
    // @ts-expect-error QuarantineOfferId nesmí být předán jako OfferId.
    acceptOffer(quarantineId);
    // @ts-expect-error OfferId nesmí být předán jako ImportId.
    acceptImport(offerId);
  });
});
