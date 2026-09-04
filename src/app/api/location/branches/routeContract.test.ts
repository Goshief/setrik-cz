import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) =>
  fs.readFileSync(path.join(root, relativePath), "utf8");

describe("/api/location/branches contract", () => {
  it("uses Supabase as the primary store source and Mapy only as fallback", () => {
    const route = read("src/app/api/location/branches/route.ts");

    expect(route).toContain("const SUPABASE_TIMEOUT_MS = 8000");
    expect(route).toContain("const persisted = await loadSupabaseBranches");
    expect(route).toContain("persisted.length === 0");
    expect(route).toContain("fallbackUsed: persisted.length === 0");
    expect(route).toContain('rest.searchParams.set("limit", "5000")');
  });

  it("keeps fallback coverage for all physical chains shown on Setrik", () => {
    const route = read("src/app/api/location/branches/route.ts");

    for (const retailer of [
      "lidl",
      "kaufland",
      "albert",
      "tesco",
      "penny",
      "billa",
      "globus",
      "dm",
      "rossmann",
      "teta",
    ]) {
      expect(route).toContain(`id: "${retailer}"`);
    }
  });
});
