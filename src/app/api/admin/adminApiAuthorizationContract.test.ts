import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const adminApiRoot = path.join(process.cwd(), "src/app/api/admin");

function walkRouteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkRouteFiles(full));
    else if (entry.name === "route.ts") out.push(full);
  }
  return out.sort();
}

describe("admin API authorization contract", () => {
  it("requires requireAdminApi on every /api/admin Route Handler", () => {
    const routes = walkRouteFiles(adminApiRoot);
    expect(routes.length).toBeGreaterThan(0);

    const missing = routes.filter((file) => {
      const source = fs.readFileSync(file, "utf8");
      return !source.includes("requireAdminApi");
    });

    expect(missing.map((file) => path.relative(process.cwd(), file))).toEqual([]);
  });

  it("loads the offer catalog through a guarded editor-data endpoint", () => {
    const source = fs.readFileSync(
      path.join(adminApiRoot, "editor-data/route.ts"),
      "utf8",
    );
    expect(source).toContain('requireAdminApi("/api/admin/editor-data", request)');
    expect(source).toContain("loadAdminEditorData");
  });
});
