import { describe, expect, it } from "vitest";
import { isIndexableProductionSite, siteOrigin } from "@/lib/siteUrl";

describe("site URL", () => {
  it("uses localhost only in development", () => {
    expect(siteOrigin({ NODE_ENV: "development" })).toBe("http://localhost:3000");
  });

  it("falls back to the canonical production origin in production", () => {
    expect(siteOrigin({ NODE_ENV: "production" })).toBe("https://setrik.cz");
  });

  it("uses an explicit Cloudflare preview origin without indexing it", () => {
    const env = {
      NODE_ENV: "production",
      NEXT_PUBLIC_SITE_URL: "https://setrik-cz.example.workers.dev",
    } as const;

    expect(siteOrigin(env)).toBe("https://setrik-cz.example.workers.dev");
    expect(isIndexableProductionSite(env)).toBe(false);
  });

  it("accepts only absolute HTTP(S) configured URLs", () => {
    expect(siteOrigin({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "not a URL" })).toBe("https://setrik.cz");
  });
});