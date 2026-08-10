import { afterEach, describe, expect, it, vi } from "vitest";
import {
  requestSearchSuggestions,
  scheduleSearchSuggestionRequest,
  shouldRequestSearchSuggestions,
  suggestionUiEvent,
} from "./searchSuggestionClient";
import {
  buildSearchSuggestions,
  SEARCH_SUGGESTION_MAX_RESULTS,
  type SearchSuggestion,
} from "./searchSuggestions";

function suggestion(id: string): SearchSuggestion {
  return {
    id,
    name: `Produkt ${id}`,
    store: "Lidl",
    price: "10.00",
    pack: null,
    imageUrl: null,
    href: `/nabidka/${id}`,
    productIdentity: `family:produkt-${id}`,
  };
}

function dbRow(
  id: number,
  family: string,
  storeId = "lidl",
): Record<string, unknown> {
  return {
    id,
    store_id: storeId,
    extracted_name: `Produkt ${family}`,
    normalized_name: `produkt ${family}`,
    brand: null,
    brand_canonical: null,
    price_total: 10,
    pack_qty: 1,
    pack_unit: "ks",
    pack_unit_qty: 1,
    product_family_key: family,
    approved_image_key: null,
    suggested_image_key: null,
    image_key: null,
    candidate_image_key: null,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("search suggestions", () => {
  it("spouští dotaz až od dvou znaků", () => {
    expect(shouldRequestSearchSuggestions("")).toBe(false);
    expect(shouldRequestSearchSuggestions("a")).toBe(false);
    expect(shouldRequestSearchSuggestions("ab")).toBe(true);
  });

  it("čeká na debounce a posílá jen jeden stabilizovaný request", async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ suggestions: [suggestion("1")] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const onResult = vi.fn();

    scheduleSearchSuggestionRequest("ma", onResult, {
      delayMs: 275,
      fetchImpl: fetchImpl as typeof fetch,
    });
    await vi.advanceTimersByTimeAsync(274);
    expect(fetchImpl).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await vi.runAllTimersAsync();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith([suggestion("1")]);
  });

  it("vrací maximálně osm produktů a deduplikuje stejnou identitu mezi obchody", () => {
    const rows = [
      dbRow(1, "maslo-250-g", "lidl"),
      dbRow(2, "maslo-250-g", "kaufland"),
      ...Array.from({ length: 12 }, (_, index) =>
        dbRow(index + 3, `produkt-${index}`),
      ),
    ];
    const result = buildSearchSuggestions(rows);
    expect(result).toHaveLength(SEARCH_SUGGESTION_MAX_RESULTS);
    expect(
      result.filter((item) => item.productIdentity === "family:maslo-250-g"),
    ).toHaveLength(1);
  });

  it("kliknutí vrátí detail nabídky a Escape zavře seznam", () => {
    expect(
      suggestionUiEvent(
        { open: true, navigateTo: null },
        { type: "suggestion-click", href: "/nabidka/42" },
      ),
    ).toEqual({ open: false, navigateTo: "/nabidka/42" });
    expect(
      suggestionUiEvent(
        { open: true, navigateTo: null },
        { type: "escape" },
      ).open,
    ).toBe(false);
  });

  it("při chybě requestu vrátí prázdný fallback", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("Supabase unavailable");
    });
    const result = await requestSearchSuggestions(
      "maslo",
      new AbortController().signal,
      fetchImpl as typeof fetch,
    );
    expect(result).toEqual([]);
  });
});
