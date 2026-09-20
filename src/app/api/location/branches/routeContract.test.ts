import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) =>
  fs.readFileSync(path.join(root, relativePath), "utf8");

describe("/api/location/branches contract", () => {
  it("uses Supabase as the authoritative primary source and Mapy only after a true empty Supabase result", () => {
    const route = read("src/app/api/location/branches/route.ts");

    expect(route).toContain("getSupabaseUrlFromEnv");
    expect(route).toContain("createResilientFetch");
    expect(route).toContain("const supabase = await loadSupabaseBranches");
    expect(route).toContain("if (!supabase.ok)");
    expect(route).toContain('error: "branches_primary_source_unavailable"');
    expect(route).toContain("const persisted = supabase.rows");
    expect(route).toContain("persisted.length === 0");
    expect(route).toContain("const fallbackUsed = persisted.length === 0 && currentPoi.length > 0");
    expect(route).toContain('rest.searchParams.set("limit", "400")');
  });

  it("never converts a Supabase timeout/error into a successful empty branch list", () => {
    const route = read("src/app/api/location/branches/route.ts");

    expect(route).toContain("type SupabaseBranchLoad");
    expect(route).toContain("return { ok: false, rows: [] }");
    expect(route).toContain("return { ok: true, rows:");
    expect(route).toContain('{ status: 503, headers: { "Cache-Control": "no-store" } }');
    expect(route).toContain('"Cache-Control": branches.length ? "private, max-age=60" : "no-store"');
  });

  it("exposes fallbackUsed at the top level so production smoke does not read sources.fallbackUsed only", () => {
    const route = read("src/app/api/location/branches/route.ts");
    const workflow = read(".github/workflows/location-production-smoke.yml");

    expect(route).toMatch(/return NextResponse\.json\(\s*\{\s*branches,\s*fallbackUsed,/);
    expect(workflow).toContain("payload.fallbackUsed ?? payload.sources?.fallbackUsed");
    expect(workflow).not.toMatch(/if \(payload\.fallbackUsed !== false\)/);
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
