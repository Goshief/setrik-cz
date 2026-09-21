import { afterEach, describe, expect, it } from "vitest";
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
