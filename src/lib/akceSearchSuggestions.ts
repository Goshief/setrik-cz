import { displayNameFromOffer } from "@/domain/offers/normalizeName";
import type { OfferRow } from "@/lib/offerDisplay";

export const AKCE_SUGGESTION_MIN_CHARS = 2;
export const AKCE_SUGGESTION_MAX_RESULTS = 8;
export const AKCE_SUGGESTION_DEBOUNCE_MS = 220;

export type AkceSearchSuggestionOption = {
  value: string;
  normalized: string;
};

export function normalizeAkceSearchText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("cs-CZ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildAkceSearchSuggestionOptions(
  offers: OfferRow[],
): AkceSearchSuggestionOption[] {
  const unique = new Map<string, AkceSearchSuggestionOption>();

  for (const offer of offers) {
    const value = displayNameFromOffer(offer).trim();
    const normalized = normalizeAkceSearchText(value);
    if (!normalized || normalized === "bez nazvu" || unique.has(normalized)) {
      continue;
    }
    unique.set(normalized, { value, normalized });
  }

  return [...unique.values()].sort((a, b) =>
    a.value.localeCompare(b.value, "cs", { sensitivity: "base" }),
  );
}

function relevance(normalized: string, query: string): number {
  if (normalized === query) return 0;
  if (normalized.startsWith(query)) return 1;
  if (normalized.split(" ").some((part) => part.startsWith(query))) return 2;
  return 3;
}

export function findAkceSearchSuggestions(
  options: AkceSearchSuggestionOption[],
  rawQuery: string,
): AkceSearchSuggestionOption[] {
  const query = normalizeAkceSearchText(rawQuery);
  if (query.length < AKCE_SUGGESTION_MIN_CHARS) return [];

  return options
    .filter((option) => option.normalized.includes(query))
    .sort(
      (a, b) =>
        relevance(a.normalized, query) - relevance(b.normalized, query) ||
        a.value.length - b.value.length ||
        a.value.localeCompare(b.value, "cs", { sensitivity: "base" }),
    )
    .slice(0, AKCE_SUGGESTION_MAX_RESULTS);
}

export function buildAkceSuggestionHref(
  currentQueryString: string,
  selectedValue: string,
): string {
  const params = new URLSearchParams(currentQueryString);
  const query = selectedValue.trim();
  if (query) params.set("q", query);
  else params.delete("q");
  params.delete("page");
  const serialized = params.toString();
  return serialized ? `/akce?${serialized}` : "/akce";
}

export type AkceComboboxKeyboardState = {
  open: boolean;
  activeIndex: number;
};

export type AkceComboboxKeyboardResult = AkceComboboxKeyboardState & {
  selectActive: boolean;
  preventDefault: boolean;
};

export function reduceAkceComboboxKey(
  state: AkceComboboxKeyboardState,
  key: string,
  suggestionCount: number,
): AkceComboboxKeyboardResult {
  if (key === "ArrowDown" && suggestionCount > 0) {
    return {
      open: true,
      activeIndex:
        state.activeIndex < 0
          ? 0
          : (state.activeIndex + 1) % suggestionCount,
      selectActive: false,
      preventDefault: true,
    };
  }
  if (key === "ArrowUp" && suggestionCount > 0) {
    return {
      open: true,
      activeIndex:
        state.activeIndex < 0
          ? suggestionCount - 1
          : (state.activeIndex - 1 + suggestionCount) % suggestionCount,
      selectActive: false,
      preventDefault: true,
    };
  }
  if (key === "Enter" && state.open && state.activeIndex >= 0) {
    return {
      ...state,
      selectActive: true,
      preventDefault: true,
    };
  }
  if (key === "Escape") {
    return {
      open: false,
      activeIndex: -1,
      selectActive: false,
      preventDefault: state.open,
    };
  }
  if (key === "Tab") {
    return {
      open: false,
      activeIndex: -1,
      selectActive: false,
      preventDefault: false,
    };
  }
  return {
    ...state,
    selectActive: false,
    preventDefault: false,
  };
}
