import { afterEach, describe, expect, it, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

describe("canonical host middleware", () => {
  it("permanently redirects www to the apex domain", async () => {
    const response = await middleware(
      new NextRequest("https://www.setrik.cz/"),
    );

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://setrik.cz/");
  });

  it("preserves the path and query string", async () => {
    const response = await middleware(
      new NextRequest("https://www.setrik.cz/akce?q=maslo&sort=price"),
    );

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://setrik.cz/akce?q=maslo&sort=price",
    );
  });
});

describe("maintenance middleware", () => {
  const previous = process.env.SETRIK_PRODUCTION_TRAFFIC_STOPPED;

  afterEach(() => {
    if (previous == null) delete process.env.SETRIK_PRODUCTION_TRAFFIC_STOPPED;
    else process.env.SETRIK_PRODUCTION_TRAFFIC_STOPPED = previous;
  });

  it("returns a 503 maintenance page without opening a session", async () => {
    process.env.SETRIK_PRODUCTION_TRAFFIC_STOPPED = "true";
    const response = await middleware(new NextRequest("https://setrik.cz/akce"));
    expect(response.status).toBe(503);
    await expect(response.text()).resolves.toContain("Probíhá údržba");
  });

  it("returns JSON for API callers", async () => {
    process.env.SETRIK_PRODUCTION_TRAFFIC_STOPPED = "true";
    const response = await middleware(
      new NextRequest("https://setrik.cz/api/health"),
    );
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      supabase: "stopped",
    });
  });
});

const auth = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth }) }));

describe("verified email gate", () => {
  beforeEach(() => {
    vi.stubEnv("SETRIK_REQUIRE_VERIFIED_EMAIL", "true");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-key");
    auth.getUser.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(["/", "/letaky", "/nabidky/banan", "/leaflet-covers/example.jpg"])("covers %s without Supabase calls for guests", async (path) => {
    const response = await middleware(new NextRequest("https://setrik.cz" + path));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.text()).toContain("Šetřík je dočasně uzamčený");
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it.each(["/api", "/api/home/offers", "/api/letaky/example/file"])("rejects unauthenticated data access at %s", async (path) => {
    const response = await middleware(new NextRequest("https://setrik.cz" + path));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Vyžaduje se účet s ověřeným e-mailem." });
  });

  it.each(["/prihlaseni", "/auth/callback", "/api/auth/login"])("leaves %s reachable", async (path) => {
    const response = await middleware(new NextRequest("https://setrik.cz" + path));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each([[null, 401], ["2026-12-10T00:00:00Z", 200]])("checks email confirmation (%s)", async (confirmation, status) => {
    auth.getUser.mockResolvedValue({ data: { user: { email: "test@example.com", email_confirmed_at: confirmation } }, error: null });
    const response = await middleware(new NextRequest("https://setrik.cz/", { headers: { cookie: "sb-test-auth-token=test" } }));
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it.each([null, "2026-12-10T00:00:00Z"])("only marks confirmed Akce documents (%s)", async confirmation => {
    auth.getUser.mockResolvedValue({ data: { user: { email: "test@example.com", email_confirmed_at: confirmation } }, error: null });
    const res = await middleware(signedRequest("/akce"));
    expect(res.headers.get("X-Akce-Verified-Document")).toBe(confirmation ? "1" : null);
    expect(auth.getUser).toHaveBeenCalledTimes(1);
  });

  function signedRequest(path = "/letaky") {
    return new NextRequest("https://setrik.cz" + path, { headers: { cookie: "sb-test-auth-token.0=test" } });
  }

  it("accepts a confirmed session after the former 1.5 second cutoff", async () => {
    vi.useFakeTimers();
    try {
      auth.getUser.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve({
        data: { user: { email: "test@example.com", email_confirmed_at: "2026-12-10" } }, error: null,
      }), 2200)));
      const pending = middleware(signedRequest());
      await vi.advanceTimersByTimeAsync(2200);
      expect((await pending).headers.get("x-middleware-next")).toBe("1");
      expect(auth.getUser).toHaveBeenCalledTimes(1);
    } finally { vi.useRealTimers(); }
  });

  it("fails closed without sending users to login on timeout", async () => {
    vi.useFakeTimers();
    try {
      auth.getUser.mockReturnValue(new Promise(() => {}));
      const pending = middleware(signedRequest());
      await vi.advanceTimersByTimeAsync(10001);
      const response = await pending;
      expect(response.status).toBe(503);
      expect(response.headers.has("set-cookie")).toBe(false);
      expect(await response.text()).toContain("Zkusit znovu");
    } finally { vi.useRealTimers(); }
  });

  it.each([[401, 401], [403, 401], [429, 503], [502, 503], [0, 503]])("handles auth status %i safely", async (status, expected) => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { status } });
    const response = await middleware(signedRequest("/api/letaky/example/file"));
    expect(response.status).toBe(expected);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.has("x-middleware-next")).toBe(false);
    expect(await response.json()).toHaveProperty("error");
  });
});
