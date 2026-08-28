/**
 * Pure analytics calculations. Tests use fixtures; production never falls back
 * to a mock dataset when the database is empty or missing.
 */

export type FunnelStepInput = {
  eventName: string;
  sessions: number;
};

export type FunnelStepResult = {
  eventName: string;
  entered: number;
  continued: number;
  exited: number;
  conversionFromPrevious: number | null;
  dropRate: number | null;
};

export type FunnelResult = {
  steps: FunnelStepResult[];
  overallConversion: number | null;
};

export function computeFunnel(steps: FunnelStepInput[]): FunnelResult {
  const resultSteps: FunnelStepResult[] = steps.map((step, index) => {
    const entered = Math.max(0, step.sessions);
    const next = steps[index + 1];
    const continued = next ? Math.min(entered, Math.max(0, next.sessions)) : entered;
    const exited = Math.max(0, entered - (next ? continued : 0));
    const conversionFromPrevious =
      index === 0 || steps[index - 1]!.sessions <= 0
        ? index === 0
          ? 1
          : null
        : entered / steps[index - 1]!.sessions;
    const dropRate = entered <= 0 ? null : exited / entered;
    return {
      eventName: step.eventName,
      entered,
      continued: next ? continued : entered,
      exited: next ? exited : 0,
      conversionFromPrevious,
      dropRate: next ? dropRate : null,
    };
  });

  const first = resultSteps[0]?.entered ?? 0;
  const last = resultSteps[resultSteps.length - 1]?.entered ?? 0;
  return {
    steps: resultSteps,
    overallConversion: first <= 0 ? null : last / first,
  };
}

export function percentChange(current: number, previous: number | null): number | null {
  if (previous == null || !Number.isFinite(previous) || previous === 0) {
    if (previous === 0 && current === 0) return 0;
    if (previous === 0 && current > 0) return null;
    return null;
  }
  return (current - previous) / previous;
}

export function rate(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  return numerator / denominator;
}

export function clampAnalyticsPagination(
  page: number,
  pageSize: number,
  maxPageSize: number,
): { page: number; pageSize: number; from: number; to: number } {
  const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
  const safeSize = Number.isFinite(pageSize)
    ? Math.min(maxPageSize, Math.max(1, Math.floor(pageSize)))
    : Math.min(25, maxPageSize);
  const from = (safePage - 1) * safeSize;
  return { page: safePage, pageSize: safeSize, from, to: from + safeSize - 1 };
}

export function pagesPerSession(pageViews: number, sessions: number): number | null {
  return rate(pageViews, sessions);
}

export type JourneyEvent = {
  occurredAt: string;
  eventName: string;
};

export function sortJourneyEvents<T extends JourneyEvent>(events: T[]): T[] {
  return [...events].sort((a, b) => {
    const delta = Date.parse(a.occurredAt) - Date.parse(b.occurredAt);
    if (delta !== 0) return delta;
    return a.eventName.localeCompare(b.eventName);
  });
}

export function sessionDurationMs(startedAt: string, lastActivityAt: string): number | null {
  const start = Date.parse(startedAt);
  const end = Date.parse(lastActivityAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return end - start;
}

export type QueryStatInput = {
  searchCount: number;
  zeroResultCount: number;
  clickCount: number;
  addToListCount: number;
};

export function searchRates(row: QueryStatInput): {
  zeroResultRate: number | null;
  ctr: number | null;
  addToListRate: number | null;
} {
  return {
    zeroResultRate: rate(row.zeroResultCount, row.searchCount),
    ctr: rate(row.clickCount, row.searchCount),
    addToListRate: rate(row.addToListCount, row.searchCount),
  };
}

export type ConversionFlags = {
  searched: boolean;
  offerClicked: boolean;
  addedToList: boolean;
  planCreated: boolean;
  registered: boolean;
};

export function conversionFlagsFromEventNames(eventNames: Iterable<string>): ConversionFlags {
  const set = new Set(eventNames);
  return {
    searched: set.has("search_performed") || set.has("search_zero_results"),
    offerClicked: set.has("offer_clicked") || set.has("search_result_clicked"),
    addedToList: set.has("add_to_list") || set.has("shopping_list_created"),
    planCreated: set.has("shopping_plan_created"),
    registered: set.has("registration_completed"),
  };
}
