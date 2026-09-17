import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseRuntimeEventsPayload } from "@/lib/analytics/parsePayload";
import { sanitizeProperties, sanitizeSearchText } from "@/lib/analytics/sanitize";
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
});
