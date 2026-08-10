import { describe, expect, it } from "vitest";
import { dateYmdInPrague } from "./pragueDate";

describe("dateYmdInPrague", () => {
  it("použije český kalendářní den na letní půlnoční hranici", () => {
    expect(dateYmdInPrague(new Date("2026-07-28T22:30:00.000Z"))).toBe(
      "2026-07-29",
    );
  });

  it("použije český kalendářní den i v zimním čase", () => {
    expect(dateYmdInPrague(new Date("2026-01-01T23:30:00.000Z"))).toBe(
      "2026-01-02",
    );
  });
});
