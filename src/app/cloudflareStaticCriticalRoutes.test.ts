import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("Cloudflare critical-route CPU guard", () => {
  it("prerenders critical public routes", () => {
    expect(read("src/app/page.tsx")).toContain('export const dynamic = "force-static"');
    expect(read("src/app/prihlaseni/page.tsx")).toContain('export const dynamic = "force-static"');
  });

  it("publishes prerendered HTML through asset-first routing", () => {
    const packageJson = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    const wrangler = read("wrangler.jsonc");
    const publisher = read("scripts/publish-cloudflare-static-routes.mjs");
    const assetHeaders = read("public/_headers");

    expect(packageJson.scripts["cf:build"]).toContain("publish-cloudflare-static-routes.mjs");
    expect(wrangler).toContain('"run_worker_first": false');
    expect(wrangler).toContain('"html_handling": "auto-trailing-slash"');
    expect(publisher).toContain('["index.html", "index.html"]');
    expect(publisher).toContain('["prihlaseni.html", "prihlaseni.html"]');
    expect(publisher).toContain('["slevy.html", "slevy.html"]');
    expect(publisher).toContain('["poloha.html", "poloha.html"]');
    expect(publisher).toContain('"api", "health"');
    expect(publisher).toContain('supabase: "not_checked"');
    expect(assetHeaders).toContain("X-Content-Type-Options: nosniff");
    expect(assetHeaders).toContain("X-Frame-Options: DENY");
    expect(assetHeaders).toContain("/api/health");
    expect(read("src/app/api/health/readiness/route.ts")).toContain('.from("offers_visible")');
  });
});
