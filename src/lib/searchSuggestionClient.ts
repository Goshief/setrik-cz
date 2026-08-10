import {
  SEARCH_SUGGESTION_DEBOUNCE_MS,
  SEARCH_SUGGESTION_MAX_RESULTS,
  SEARCH_SUGGESTION_MIN_CHARS,
  type SearchSuggestion,
} from "@/lib/searchSuggestions";

type FetchLike = typeof fetch;

export function shouldRequestSearchSuggestions(query: string): boolean {
  return query.trim().length >= SEARCH_SUGGESTION_MIN_CHARS;
}

function isSearchSuggestion(value: unknown): value is SearchSuggestion {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.name === "string" &&
    typeof row.store === "string" &&
    typeof row.price === "string" &&
    typeof row.href === "string"
  );
}

export async function requestSearchSuggestions(
  query: string,
  signal: AbortSignal,
  fetchImpl: FetchLike = fetch,
): Promise<SearchSuggestion[]> {
  if (!shouldRequestSearchSuggestions(query)) return [];
  try {
    const response = await fetchImpl(
      `/api/search/suggestions?q=${encodeURIComponent(query.trim())}`,
      { signal, headers: { Accept: "application/json" } },
    );
    if (!response.ok) return [];
    const payload = (await response.json()) as { suggestions?: unknown };
    if (!Array.isArray(payload.suggestions)) return [];
    return payload.suggestions
      .filter(isSearchSuggestion)
      .slice(0, SEARCH_SUGGESTION_MAX_RESULTS);
  } catch {
    return [];
  }
}

export function scheduleSearchSuggestionRequest(
  query: string,
  onResult: (suggestions: SearchSuggestion[]) => void,
  options?: {
    delayMs?: number;
    fetchImpl?: FetchLike;
  },
): () => void {
  const controller = new AbortController();
  if (!shouldRequestSearchSuggestions(query)) {
    onResult([]);
    return () => controller.abort();
  }

  let active = true;
  const timer = setTimeout(async () => {
    const suggestions = await requestSearchSuggestions(
      query,
      controller.signal,
      options?.fetchImpl,
    );
    if (active) onResult(suggestions);
  }, options?.delayMs ?? SEARCH_SUGGESTION_DEBOUNCE_MS);

  return () => {
    active = false;
    clearTimeout(timer);
    controller.abort();
  };
}

export type SuggestionUiState = { open: boolean; navigateTo: string | null };

export function suggestionUiEvent(
  state: SuggestionUiState,
  event:
    | { type: "escape" }
    | { type: "suggestion-click"; href: string },
): SuggestionUiState {
  if (event.type === "escape") return { ...state, open: false };
  return { open: false, navigateTo: event.href };
}
