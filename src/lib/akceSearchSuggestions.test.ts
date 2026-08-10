import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  AKCE_SUGGESTION_DEBOUNCE_MS,
  AKCE_SUGGESTION_MAX_RESULTS,
  buildAkceSearchSuggestionOptions,
  buildAkceSuggestionHref,
  findAkceSearchSuggestions,
  normalizeAkceSearchText,
  reduceAkceComboboxKey,
} from "./akceSearchSuggestions";

function offer(id: number, name: string): OfferRow {
  return {
    id: String(id),
    extracted_name: name,
    normalized_name: normalizeAkceSearchText(name),
    store_id: "test",
    brand: null,
    category: "Test",
    price_total: 10,
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
  };
}

describe("akce search suggestions", () => {
  it("používá debounce přibližně 200 ms", () => {
    expect(AKCE_SUGGESTION_DEBOUNCE_MS).toBeGreaterThanOrEqual(180);
    expect(AKCE_SUGGESTION_DEBOUNCE_MS).toBeLessThanOrEqual(250);
  });

  it("normalizuje velikost písmen, Unicode diakritiku a krajní mezery", () => {
    expect(normalizeAkceSearchText("  BANÁNY  ")).toBe("banany");
    expect(normalizeAkceSearchText("c\u030Cesnek")).toBe("cesnek");
    expect(normalizeAkceSearchText("  bílý   jogurt ")).toBe("bily jogurt");
  });

  it("staví unikátní návrhy ze skutečných nabídek a vrací nejvýše osm", () => {
    const options = buildAkceSearchSuggestionOptions([
      offer(1, "Banány"),
      offer(2, "BANÁNY"),
      offer(3, "Banánový jogurt"),
      ...Array.from({ length: 10 }, (_, index) =>
        offer(index + 4, `Banánový výrobek ${index}`),
      ),
    ]);
    const result = findAkceSearchSuggestions(options, "  BAN ");

    expect(result).toHaveLength(AKCE_SUGGESTION_MAX_RESULTS);
    expect(result[0]?.value).toBe("Banány");
    expect(
      result.filter((item) => item.normalized === "banany"),
    ).toHaveLength(1);
  });

  it("hledá shodně s diakritikou i bez ní a krátký dotaz ignoruje", () => {
    const options = buildAkceSearchSuggestionOptions([
      offer(1, "Česnek"),
      offer(2, "Český jogurt"),
    ]);

    expect(findAkceSearchSuggestions(options, "cesn")).toEqual([
      { value: "Česnek", normalized: "cesnek" },
    ]);
    expect(findAkceSearchSuggestions(options, "česn")).toEqual([
      { value: "Česnek", normalized: "cesnek" },
    ]);
    expect(findAkceSearchSuggestions(options, " č ")).toEqual([]);
    expect(findAkceSearchSuggestions(options, "neexistuje")).toEqual([]);
  });

  it("při výběru zachová filtry, řazení i neznámý parametr a zruší stránku", () => {
    expect(
      buildAkceSuggestionHref(
        "store=kaufland&category=Ovoce&sort=price_asc&loyalty=1&page=4&campaign=leto",
        " Banány ",
      ),
    ).toBe(
      "/akce?store=kaufland&category=Ovoce&sort=price_asc&loyalty=1&campaign=leto&q=Ban%C3%A1ny",
    );
  });

  it("obsluhuje šipky, Enter, Escape a Tab bez uvěznění fokusu", () => {
    const down = reduceAkceComboboxKey(
      { open: false, activeIndex: -1 },
      "ArrowDown",
      3,
    );
    expect(down).toMatchObject({
      open: true,
      activeIndex: 0,
      preventDefault: true,
    });
    expect(
      reduceAkceComboboxKey(down, "ArrowUp", 3),
    ).toMatchObject({ activeIndex: 2 });
    expect(
      reduceAkceComboboxKey(
        { open: true, activeIndex: 1 },
        "Enter",
        3,
      ),
    ).toMatchObject({ selectActive: true, preventDefault: true });
    expect(
      reduceAkceComboboxKey(
        { open: true, activeIndex: 1 },
        "Escape",
        3,
      ),
    ).toMatchObject({ open: false, activeIndex: -1 });
    expect(
      reduceAkceComboboxKey(
        { open: true, activeIndex: 1 },
        "Tab",
        3,
      ),
    ).toMatchObject({
      open: false,
      activeIndex: -1,
      preventDefault: false,
    });
  });
});
