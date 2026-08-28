import { describe, expect, it } from "vitest";
import { computeFunnel, percentChange, rate } from "./calculations";
import { resolveAnalyticsRange } from "./dateRange";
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
  });
});
