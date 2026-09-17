import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseRuntimeEventsPayload } from "@/lib/analytics/parsePayload";
import {
  consumeRuntimeEventsBudget,
  resetRuntimeEventsBudgetForTests,
  runtimeEventsNetworkRateKey,
} from "@/lib/analytics/rateLimit";
import { analyticsOverviewErrorMessage } from "@/lib/analytics/overviewError";
import {
  sanitizeProperties,
  sanitizeReferrer,
  sanitizeSearchText,
} from "@/lib/analytics/sanitize";
import { toCanonicalEventName } from "@/lib/analytics/taxonomy";
import { parseBrowserFamily, parseDeviceCategory } from "@/lib/analytics/uaHints";
import { isAllowedIngestRequest } from "@/lib/analytics/ingestOrigin";

const root = process.cwd();

function sql(fileName: string): string {
  return readFileSync(path.join(root, "sql", fileName), "utf8");
}

function source(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

describe("first-party web analytics", () => {
  it("maps Vercel-era and catalog names onto the stored taxonomy", () => {
    expect(toCanonicalEventName("homepage_view")).toBe("page_view");
    expect(toCanonicalEventName("offer_card_click")).toBe("offer_clicked");
    expect(toCanonicalEventName("search_submit")).toBe("search_performed");
    expect(toCanonicalEventName("page_view")).toBe("page_view");
    expect(toCanonicalEventName("invented_kpi")).toBeNull();
  });

  it("redacts secrets, emails and phone numbers before ingest", () => {
    expect(
      sanitizeProperties({
        result_count: 3,
        access_token: "secret",
        nested: { password: "secret" },
      }),
    ).toEqual({ result_count: 3, nested: {} });
    expect(sanitizeSearchText("a@b.cz +420 777 111 222")).toBe("[email] [phone]");
    expect(
      sanitizeProperties({
        query: "mléko secret",
        search_query: "raw search",
        search_query_normalized: "mleko",
        result_count: 4,
      }),
    ).toEqual({ result_count: 4 });
  });

  it("stores referrer origin and path without query or fragment", () => {
    expect(sanitizeReferrer("https://google.com/search?q=secret-token&foo=1#frag")).toBe(
      "https://google.com/search",
    );
    expect(sanitizeReferrer("/akce?utm_content=abc#top")).toBe("/akce");
  });

  it("parses a page_view batch and rejects unknown events", () => {
    const parsed = parseRuntimeEventsPayload(
      {
        events: [
          {
            event_name: "page_view",
            anonymous_id: "anonymous-123",
            session_id: "session-123",
            pathname: "/",
          },
        ],
      },
      200,
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.events[0]).toMatchObject({
        eventName: "page_view",
        pathname: "/",
        anonymousId: "anonymous-123",
      });
    }

    const invalid = parseRuntimeEventsPayload(
      {
        events: [
          {
            event_name: "invented_kpi",
            anonymous_id: "anonymous-123",
            session_id: "session-123",
          },
        ],
      },
      200,
    );
    expect(invalid.ok).toBe(false);
  });

  it("keeps search text off JSONB properties and strips referrer query strings", () => {
    const parsed = parseRuntimeEventsPayload(
      {
        session: {
          initial_referrer: "https://example.com/from?token=abc#frag",
        },
        events: [
          {
            event_name: "search_performed",
            anonymous_id: "anonymous-123",
            session_id: "session-123",
            pathname: "/hledani",
            referrer: "https://setrik.cz/akce?q=secret&utm_content=x",
            properties: {
              query: "mléko",
              search_query_normalized: "mleko",
              result_count: 3,
              referrer: "https://news.example/path?sid=leak",
            },
          },
        ],
      },
      400,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.session?.initialReferrer).toBe("https://example.com/from");
    expect(parsed.events[0]).toMatchObject({
      eventName: "search_performed",
      searchQuery: "mléko",
      referrer: "https://setrik.cz/akce",
      properties: {
        result_count: 3,
        referrer: "https://news.example/path",
      },
    });
    expect(parsed.events[0]?.properties).not.toHaveProperty("query");
    expect(parsed.events[0]?.properties).not.toHaveProperty("search_query_normalized");
    expect(JSON.stringify(parsed.events[0]?.properties)).not.toContain("secret");
    expect(JSON.stringify(parsed.events[0]?.properties)).not.toContain("sid=leak");
  });

  it("keeps the analytics schema private to service_role", () => {
    const migration = sql("042_web_analytics.sql");
    expect(migration).toContain("create table if not exists public.analytics_events");
    expect(migration).toContain("create table if not exists public.analytics_sessions");
    expect(migration).toMatch(/enable row level security/i);
    expect(migration).toContain(
      "revoke all on table public.analytics_events from public, anon, authenticated",
    );
    expect(migration).toContain("grant all on table public.analytics_events to service_role");
    expect(migration).not.toMatch(/grant select on public\.analytics_events to anon/i);
    expect(migration).toContain("grant execute on function public.analytics_event_counts");
    expect(migration).toContain("to service_role");

    const visitorCounts = sql("043_analytics_session_visitor_counts.sql");
    expect(visitorCounts).toContain(
      "count(distinct s.anonymous_id) filter (where s.is_returning = false)",
    );
    expect(visitorCounts).toContain(
      "count(distinct s.anonymous_id) filter (where s.is_returning = true)",
    );
  });

  it("rate-limits by hashed IP, not by client-supplied anonymous_id", () => {
    resetRuntimeEventsBudgetForTests();
    const ipA = new Request("https://setrik.cz/api/runtime-events", {
      headers: { "cf-connecting-ip": "203.0.113.10" },
    });
    const ipB = new Request("https://setrik.cz/api/runtime-events", {
      headers: { "cf-connecting-ip": "203.0.113.11" },
    });
    expect(runtimeEventsNetworkRateKey(ipA)).toBe(
      runtimeEventsNetworkRateKey(
        new Request("https://setrik.cz/api/runtime-events", {
          headers: { "cf-connecting-ip": "203.0.113.10", "x-anonymous-id": "ignored" },
        }),
      ),
    );
    expect(runtimeEventsNetworkRateKey(ipA)).not.toBe(runtimeEventsNetworkRateKey(ipB));

    const key = runtimeEventsNetworkRateKey(ipA);
    expect(consumeRuntimeEventsBudget(key, 120).allowed).toBe(true);
    expect(consumeRuntimeEventsBudget(key, 1).allowed).toBe(false);
    expect(consumeRuntimeEventsBudget(runtimeEventsNetworkRateKey(ipB), 1).allowed).toBe(true);
  });

  it("collects page views in the public shell and exposes an admin overview", () => {
    expect(source("src/app/layout.tsx")).toContain("AnalyticsProvider");
    expect(source("src/components/analytics/AnalyticsProvider.tsx")).toContain("trackPageView");
    expect(source("src/app/admin/analytics/page.tsx")).toContain(
      'requireAdminPage("/admin/analytics")',
    );
    expect(source("src/app/api/admin/analytics/overview/route.ts")).toContain(
      'requireAdminApi("/api/admin/analytics/overview"',
    );
    expect(source("src/app/api/admin/analytics/overview/route.ts")).toContain("getSupabaseAdmin()");
  });

  it("classifies device and browser without storing the raw user-agent", () => {
    expect(parseDeviceCategory("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(
      "mobile",
    );
    expect(parseBrowserFamily("Mozilla/5.0 Chrome/128.0.0.0 Safari/537.36")).toBe("chrome");
    expect(source("src/lib/analytics/ingest.ts")).not.toContain("user_agent:");
  });

  it("allows loopback Host/Origin aliases and rejects cross-site origins", () => {
    expect(
      isAllowedIngestRequest(
        new Request("http://[::1]:3000/api/runtime-events", {
          headers: {
            origin: "http://127.0.0.1:3000",
            host: "127.0.0.1:3000",
            "sec-fetch-site": "same-origin",
          },
        }),
      ),
    ).toBe(true);
    expect(
      isAllowedIngestRequest(
        new Request("https://setrik.cz/api/runtime-events", {
          headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
        }),
      ),
    ).toBe(false);
  });

  it("reads the API error message instead of rendering [object Object]", () => {
    expect(
      analyticsOverviewErrorMessage({ code: "QUERY_FAILED", message: "Analytics query failed." }),
    ).toBe("Analytics query failed.");
    expect(analyticsOverviewErrorMessage("[object Object]")).toBe("[object Object]");
    expect(analyticsOverviewErrorMessage({ code: "QUERY_FAILED" })).toBe(
      "Přehled analytiky se nepodařilo načíst.",
    );
    expect(source("src/components/admin/WebAnalyticsPanel.tsx")).toContain(
      "analyticsOverviewErrorMessage",
    );
  });
});
