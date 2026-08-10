import { describe, it, expect } from "vitest";
import {
  mapFeedSortToHomeOffersSort,
  parseFeedSort,
  rowLimitForFeedSort,
} from "./feedSort";

describe("parseFeedSort", () => {
  it("na /hledani s dotazem je výchozí největší rozdíl", () => {
    expect(
      parseFeedSort(undefined, {
        page: "hledani",
        hasSearchQuery: true,
      }),
    ).toBe("savings_desc");
  });

  it("na domovské stránce bez dotazu je výchozí podle data", () => {
    expect(
      parseFeedSort(undefined, {
        page: "home",
        hasSearchQuery: false,
      }),
    ).toBe("date_desc");
  });

  it("respektuje explicitní sort z URL", () => {
    expect(
      parseFeedSort("store_asc", {
        page: "hledani",
        hasSearchQuery: true,
      }),
    ).toBe("store_asc");
  });
});

describe("mapFeedSortToHomeOffersSort / rowLimitForFeedSort", () => {
  it("savings_desc mapuje na date_desc a bere větší vzorek", () => {
    expect(mapFeedSortToHomeOffersSort("savings_desc")).toBe("date_desc");
    expect(rowLimitForFeedSort("savings_desc")).toBe(500);
  });

  it("ostatní řazení: limit 200", () => {
    expect(rowLimitForFeedSort("valid_to_asc")).toBe(200);
  });
});
