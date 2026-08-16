import { describe, expect, it } from "vitest";
import { isIndexableProductionSite, siteOrigin } from "@/lib/siteUrl";

describe("site URL", () => {
  it("uses localhost only in development", () => {
    expect(siteOrigin({ NODE_ENV: "development" })).toBe("http://localhost:3000");
  });

  it("falls back to the canonical production origin in production", () => {
    expect(siteOrigin({ NODE_ENV: "production" })).toBe("https://setrik.cz");
  });

  it("uses the Vercel deployment URL and disables indexing in Preview", () => {
    const env = {
      NODE_ENV: "production",
      VERCEL_ENV: "preview",
      VERCEL_URL: "setrik-git-fix.example.vercel.app",
      NEXT_PUBLIC_SITE_URL: "https://setrik.cz",
    } as const;

    expect(siteOrigin(env)).toBe("https://setrik-git-fix.example.vercel.app");
    expect(isIndexableProductionSite(env)).toBe(false);
  });

  it("accepts only absolute HTTP(S) configured URLs", () => {
    expect(
      siteOrigin({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "not a URL" }),
    ).toBe("https://setrik.cz");
  });
});
