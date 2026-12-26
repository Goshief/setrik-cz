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

  it.each(["/muj-ucet", "/muj-nakupni-seznam", "/zrnka", "/plan-nakupu", "/admin", "/nabidky/banan", "/index.html", "/zrnka.html"])("covers %s without Supabase calls for guests", async (path) => {
    const response = await middleware(new NextRequest("https://setrik.cz" + path));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.text()).toContain("Tato funkce vyžaduje přihlášení");
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it.each(["GET", "HEAD"])("opens only public read routes for %s", async method => {
    const id = "28feed81-1d11-41ee-b1b5-ea3778a558c7";
    const paths = ["/", "/akce", "/hledani", "/letaky", "/slevy", "/slevy/mleko", "/obchody", "/obchody/lidl",
      "/letaky/" + id, "/api/letaky/" + id + "/file", "/api/letaky/" + id + "/page?n=2",
      "/api/letaky/" + id + "/offers?page=all", "/api/letaky/" + id + "/cover",
      "/api/letaky", "/api/letaky/pobocky", "/api/home/offers", "/api/akce/offers", "/api/search/suggestions",
      "/api/assistant/offers", "/produkt/tatarska-omacka-1565", "/nabidky/tatarska-omacka-lidl-1565",
      "/nabidky/produkty/kania-tatarska-omacka-premium-380-ml", "/nabidky/skupiny/tatarska-omacka",
      "/nabidky/verejne/tatarska-omacka-lidl-1565", "/nabidky", "/sitemap.xml", "/robots.txt",
      "/pdfjs/pdf.worker.min.mjs", "/store-logos/custom-lidl.svg", "/category-images/dairy.webp",
      "/podminky", "/soukromi", "/cookies"];
    for (const path of paths) {
      expect((await middleware(new NextRequest("https://setrik.cz" + path, { method }))).headers.get("x-middleware-next"), path).toBe("1");
    }
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it("does not unlock private paths or non-document methods", async () => {
    for (const path of ["/admin", "/api/admin", "/api/offers/export", "/api/shopping-list/offers", "/api/plan-nakupu/offers", "/api/letaky/28feed81-1d11-41ee-b1b5-ea3778a558c7/import", "/nabidky/obchody/lidl/kania", "/nabidky/produkty/kania/private", "/nabidky/skupiny/kania/private"]) {
      expect((await middleware(new NextRequest("https://setrik.cz" + path))).status).toBe(401);
    }
    for (const path of ["/", "/akce", "/api/akce/offers", "/api/letaky", "/nabidky/produkty/kania"]) {
      for (const method of ["POST", "PUT", "DELETE", "PATCH"]) expect((await middleware(new NextRequest("https://setrik.cz" + path, { method }))).status).toBe(401);
    }
    auth.getUser.mockResolvedValue({ data: { user: { email: "test@example.com", email_confirmed_at: "2026-12-10" } }, error: null });
    expect((await middleware(signedRequest("/muj-ucet"))).headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["/api", "/api/shopping-list/offers", "/api/letaky/example/file"])("rejects unauthenticated data access at %s", async (path) => {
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
    const response = await middleware(new NextRequest("https://setrik.cz/muj-ucet", { headers: { cookie: "sb-test-auth-token=test" } }));
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("marks every public default Akce document without touching auth", async () => {
    for (const request of [new NextRequest("https://setrik.cz/akce"), signedRequest("/akce")]) {
      const response = await middleware(request);
      expect(response.headers.get("X-Akce-Public-Document")).toBe("1");
    }
    expect((await middleware(new NextRequest("https://setrik.cz/akce?q=maslo"))).headers.get("X-Akce-Public-Document")).toBeNull();
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  function signedRequest(path = "/muj-ucet") {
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
