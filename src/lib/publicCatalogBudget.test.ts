import { describe, expect, it, vi } from "vitest";
import {
  checkPublicCatalogBudget,
  type PublicCatalogBudgetBindings,
} from "./publicCatalogBudget";

function request(path: string, ip = "203.0.113.10", extra?: Record<string, string>) {
  return new Request(`https://setrik.cz${path}`, {
    headers: { "cf-connecting-ip": ip, ...extra },
  });
}

function bindings(allAllowed = true, discoveryAllowed = true) {
  const all = vi.fn().mockResolvedValue({ success: allAllowed });
  const discovery = vi.fn().mockResolvedValue({ success: discoveryAllowed });
  const env: PublicCatalogBudgetBindings = {
    PUBLIC_CATALOG_BUDGET: { limit: all },
    PUBLIC_DISCOVERY_BUDGET: { limit: discovery },
  };
  return { env, all, discovery };
}

describe("public catalog Worker request budgets", () => {
  it("shares the same IP budget across paths, queries, and spoofed X-Forwarded-For", async () => {
    const { env, all, discovery } = bindings();
    expect(await checkPublicCatalogBudget(request("/api/akce/offers?q=maslo", "203.0.113.10"), "discovery", env)).toBeNull();
    expect(await checkPublicCatalogBudget(request("/api/assistant/offers?q=banany", "203.0.113.10", { "x-forwarded-for": "198.51.100.9" }), "discovery", env)).toBeNull();
    expect(await checkPublicCatalogBudget(request("/api/home/offers?page=1", "203.0.113.10"), "home", env)).toBeNull();
    expect(all).toHaveBeenCalledTimes(3);
    expect(discovery).toHaveBeenCalledTimes(2);
    expect(all.mock.calls.map(([item]) => item.key)).toEqual([
      "public-catalog:203.0.113.10",
      "public-catalog:203.0.113.10",
      "public-catalog:203.0.113.10",
    ]);
    expect(discovery.mock.calls.map(([item]) => item.key)).toEqual([
      "public-catalog:203.0.113.10",
      "public-catalog:203.0.113.10",
    ]);
  });

  it("rejects shared-budget exhaustion with 429 before discovery budget", async () => {
    const { env, discovery } = bindings(false);
    const response = await checkPublicCatalogBudget(request("/api/akce/offers"), "discovery", env);
    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBe("60");
    expect(response?.headers.get("Cache-Control")).toBe("no-store");
    expect((await response?.json()).offers).toEqual([]);
    expect(discovery).not.toHaveBeenCalled();
  });

  it("rejects discovery-budget exhaustion independently", async () => {
    const { env, discovery } = bindings(true, false);
    const response = await checkPublicCatalogBudget(request("/api/search/suggestions?q=maslo"), "discovery", env);
    expect(response?.status).toBe(429);
    expect(discovery).toHaveBeenCalledTimes(1);
  });

  it("fails closed without a trusted Cloudflare client IP or binding", async () => {
    const { env, all } = bindings();
    const absentIp = await checkPublicCatalogBudget(new Request("https://setrik.cz/api/akce/offers", {
      headers: { "x-forwarded-for": "203.0.113.10" },
    }), "discovery", env);
    expect(absentIp?.status).toBe(503);
    expect(absentIp?.headers.get("Cache-Control")).toBe("no-store");
    const absentBinding = await checkPublicCatalogBudget(request("/api/home/offers"), "home", {});
    expect(absentBinding?.status).toBe(503);
    expect(all).not.toHaveBeenCalled();
  });

  it("fails closed on a binding error rather than reading privileged data", async () => {
    const { env, all } = bindings();
    all.mockRejectedValueOnce(new Error("Cloudflare quota unavailable"));
    const response = await checkPublicCatalogBudget(request("/api/home/offers"), "home", env);
    expect(response?.status).toBe(503);
    expect((await response?.json()).unavailable).toBe(true);
  });

  it("does not charge the secondary discovery budget for home responses", async () => {
    const { env, discovery } = bindings();
    expect(await checkPublicCatalogBudget(request("/api/home/offers"), "home", env)).toBeNull();
    expect(discovery).not.toHaveBeenCalled();
  });
});
