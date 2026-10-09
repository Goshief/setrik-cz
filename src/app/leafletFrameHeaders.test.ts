import { describe, expect, it, vi } from "vitest";
vi.mock("@opennextjs/cloudflare", () => ({ initOpenNextCloudflareForDev: () => undefined }));
import config from "../../next.config";

describe("leaflet PDF embedding headers", () => {
  it("allows only same-origin leaflet readers while keeping other pages protected", async () => {
    const rules = await config.headers!();
    const global = rules.find((rule) => rule.source === "/:path*");
    const pdf = rules.find((rule) => rule.source === "/api/letaky/:id/file");
    expect(global?.headers).toContainEqual({ key: "X-Frame-Options", value: "DENY" });
    expect(pdf?.headers).toContainEqual({ key: "X-Frame-Options", value: "SAMEORIGIN" });
    expect(pdf?.headers).toContainEqual({ key: "Content-Security-Policy", value: "frame-ancestors 'self'" });
    expect(rules.indexOf(pdf!)).toBeGreaterThan(rules.indexOf(global!));
  });
});
