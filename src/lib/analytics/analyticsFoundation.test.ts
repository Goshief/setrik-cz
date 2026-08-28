import { describe, expect, it } from "vitest";
import {
  clampAnalyticsPagination,
  computeFunnel,
  percentChange,
  rate,
  sessionDurationMs,
  sortJourneyEvents,
} from "./calculations";
import { resolveAnalyticsRange } from "./dateRange";
import { safeCsvCell } from "./csv";
import {
  MAX_RUNTIME_EVENTS_BODY_BYTES,
  parseRuntimeEventsPayload,
} from "./parsePayload";
import { runtimeEventsRateKey } from "./rateLimit";
import { sanitizeProperties, sanitizeSearchText } from "./sanitize";

const event = {
  event_name: "search_performed",
  anonymous_id: "anonymous-123",
  session_id: "session-123",
  search_query: "Máslo",
  properties: { result_count: 4 },
};

describe("analytics payload contract", () => {
  it("accepts allowlisted events and derives normalized search", () => {
    const parsed = parseRuntimeEventsPayload({ events: [event] }, 100);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.events[0]?.eventName).toBe("search_performed");
    expect(parsed.events[0]?.searchQueryNormalized).toBe("máslo");
    expect(parsed.events[0]?.eventId).toMatch(/^legacy_session-123_/);
  });

  it("preserves a client event id for retry deduplication", () => {
    const parsed = parseRuntimeEventsPayload(
      { events: [{ ...event, event_id: "event-retry-123" }] },
      100,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.events[0]?.eventId).toBe("event-retry-123");
  });

  it("rejects unknown names, oversized payloads, and mixed sessions", () => {
    expect(
      parseRuntimeEventsPayload(
        { ...event, event_name: "arbitrary_event" },
        100,
      ).ok,
    ).toBe(false);
    expect(
      parseRuntimeEventsPayload(event, MAX_RUNTIME_EVENTS_BODY_BYTES + 1).ok,
    ).toBe(false);
    expect(
      parseRuntimeEventsPayload(
        {
          events: [
            event,
            { ...event, session_id: "other-session" },
          ],
        },
        200,
      ).ok,
    ).toBe(false);
  });

  it("redacts direct identifiers and sensitive property keys", () => {
    expect(sanitizeSearchText("mail me a@b.cz or +420 777 111 222")).toBe(
      "mail me [email] or [phone]",
    );
    expect(
      sanitizeProperties({ token: "secret", nested: { email: "a@b.cz" }, ok: 2 }),
    ).toEqual({ nested: {}, ok: 2 });
  });

  it("combines a hashed network key with the anonymous id", () => {
    const key = runtimeEventsRateKey(
      new Request("https://setrik.cz/api/runtime-events", {
        headers: { "cf-connecting-ip": "192.0.2.1" },
      }),
      "anonymous-123",
    );
    expect(key).toMatch(/^h:[a-f0-9]+:a:[a-f0-9]+$/);
    expect(key).not.toContain("192.0.2.1");
    expect(key).not.toContain("anonymous-123");
  });

  it("neutralizes spreadsheet formulas in CSV exports", () => {
    expect(safeCsvCell("=HYPERLINK(\"https://evil\")")).toBe(
      "\"'=HYPERLINK(\"\"https://evil\"\")\"",
    );
  });
});

describe("analytics calculations", () => {
  it("uses Prague calendar ranges and previous-period comparison", () => {
    const range = resolveAnalyticsRange({
      preset: "last_7",
      now: new Date("2026-08-28T12:00:00Z"),
    });
    expect(range.end.getTime()).toBeGreaterThan(range.start.getTime());
    expect(range.previousEndIso).toBe(range.startIso);
  });

  it("calculates ordered funnel rates without division errors", () => {
    expect(rate(5, 10)).toBe(0.5);
    expect(rate(1, 0)).toBeNull();
    expect(percentChange(12, 10)).toBe(0.2);
    const funnel = computeFunnel([
      { eventName: "session_started", sessions: 10 },
      { eventName: "search_performed", sessions: 5 },
      { eventName: "add_to_list", sessions: 2 },
    ]);
    expect(funnel.overallConversion).toBe(0.2);
    expect(funnel.steps[1]?.conversionFromPrevious).toBe(0.5);
    expect(funnel.steps[1]).toMatchObject({ entered: 5, continued: 2, exited: 3, dropRate: 0.6 });
  });

  it("orders journey events, calculates duration, and clamps server pagination", () => {
    const ordered = sortJourneyEvents([
      { occurredAt: "2026-08-28T10:00:02Z", eventName: "offer_clicked" },
      { occurredAt: "2026-08-28T10:00:01Z", eventName: "page_view" },
    ]);
    expect(ordered.map((item) => item.eventName)).toEqual(["page_view", "offer_clicked"]);
    expect(sessionDurationMs("2026-08-28T10:00:00Z", "2026-08-28T10:02:30Z")).toBe(150_000);
    expect(clampAnalyticsPagination(-2, 500, 50)).toEqual({
      page: 1,
      pageSize: 50,
      from: 0,
      to: 49,
    });
  });
});

describe("production analytics data contract", () => {
  it("does not define a production mock-data fallback", async () => {
    const source = await import("node:fs/promises");
    const files = [
      "src/lib/admin/analytics/overview.ts",
      "src/lib/admin/analytics/live.ts",
      "src/lib/admin/analytics/eventsExplorer.ts",
      "src/lib/admin/analytics/funnels.ts",
      "src/lib/admin/analytics/journeys.ts",
      "src/lib/admin/analytics/searchIntelligence.ts",
    ];
    for (const file of files) {
      const text = await source.readFile(file, "utf8");
      expect(text).not.toMatch(/mockData|demoData|fixtureData/);
    }
  });
});
