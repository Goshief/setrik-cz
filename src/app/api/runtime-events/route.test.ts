import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRuntimeEventsBudgetForTests } from "@/lib/analytics/rateLimit";

const persistRuntimeEvents = vi.fn();

vi.mock("@/lib/analytics/ingest", () => ({
  persistRuntimeEvents: (...args: unknown[]) => persistRuntimeEvents(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(async () => ({})),
}));
vi.mock("@/lib/supabase/authServer", () => ({
  getServerUserSafe: vi.fn(async () => ({ user: null })),
}));

const validBody = {
  events: [
    {
      event_name: "page_view",
      anonymous_id: "anonymous-123",
      session_id: "session-123",
      pathname: "/akce",
    },
  ],
};

describe("POST /api/runtime-events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRuntimeEventsBudgetForTests();
    persistRuntimeEvents.mockResolvedValue({ accepted: 1, configured: true });
  });

  it("accepts a bounded same-origin JSON batch", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("https://setrik.cz/api/runtime-events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://setrik.cz",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify(validBody),
      }),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      data: { accepted: 1, configured: true },
    });
    expect(persistRuntimeEvents).toHaveBeenCalledOnce();
  });

  it("rejects cross-site, non-JSON, and unknown events without persistence", async () => {
    const { POST } = await import("./route");
    const crossSite = await POST(
      new Request("https://setrik.cz/api/runtime-events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://evil.example",
        },
        body: JSON.stringify(validBody),
      }),
    );
    expect(crossSite.status).toBe(403);

    const wrongType = await POST(
      new Request("https://setrik.cz/api/runtime-events", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify(validBody),
      }),
    );
    expect(wrongType.status).toBe(415);

    const invalid = await POST(
      new Request("https://setrik.cz/api/runtime-events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...validBody,
          events: [{ ...validBody.events[0], event_name: "invented_kpi" }],
        }),
      }),
    );
    expect(invalid.status).toBe(400);
    expect(persistRuntimeEvents).not.toHaveBeenCalled();
  });

  it("accepts loopback aliases when Host matches the browser origin", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://[::1]:3000/api/runtime-events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://127.0.0.1:3000",
          host: "127.0.0.1:3000",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify(validBody),
      }),
    );
    expect(response.status).toBe(200);
    expect(persistRuntimeEvents).toHaveBeenCalledOnce();
  });

  it("rejects oversized payloads before persistence", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("https://setrik.cz/api/runtime-events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": String(65 * 1024),
        },
        body: JSON.stringify(validBody),
      }),
    );
    expect(response.status).toBe(413);
    expect(persistRuntimeEvents).not.toHaveBeenCalled();
  });

  it("sanitizes sensitive fields before persistence", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("https://setrik.cz/api/runtime-events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          events: [
            {
              ...validBody.events[0],
              event_name: "search_performed",
              search_query: "a@b.cz +420 777 111 222",
              properties: {
                result_count: 2,
                access_token: "secret",
                nested: { password: "secret" },
              },
            },
          ],
        }),
      }),
    );
    expect(response.status).toBe(200);
    const input = persistRuntimeEvents.mock.calls[0]?.[0] as {
      events: Array<{ searchQuery: string; properties: Record<string, unknown> }>;
    };
    expect(input.events[0]).toMatchObject({
      searchQuery: "[email] [phone]",
      properties: { result_count: 2, nested: {} },
    });
    expect(JSON.stringify(input)).not.toContain("secret");
  });

  it("rate-limits the same IP even when anonymous_id rotates", async () => {
    const { POST } = await import("./route");
    const post = (anonymousId: string) =>
      POST(
        new Request("https://setrik.cz/api/runtime-events", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://setrik.cz",
            "sec-fetch-site": "same-origin",
            "cf-connecting-ip": "203.0.113.77",
          },
          body: JSON.stringify({
            events: Array.from({ length: 25 }, (_, index) => ({
              event_name: "page_view",
              event_id: `${anonymousId}-${index}`,
              anonymous_id: anonymousId,
              session_id: `session-${anonymousId}`,
              pathname: "/",
            })),
          }),
        }),
      );

    for (let i = 0; i < 4; i += 1) {
      const allowed = await post(`anon-${i}`);
      expect(allowed.status).toBe(200);
    }
    const limited = await post("anon-rotated");
    expect(limited.status).toBe(429);
    await expect(limited.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED" },
    });
    expect(persistRuntimeEvents).toHaveBeenCalledTimes(4);
  });
});
