import { beforeEach, describe, expect, it, vi } from "vitest";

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
});
