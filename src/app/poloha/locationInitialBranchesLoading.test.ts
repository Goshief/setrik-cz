import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const picker = fs.readFileSync(path.join(process.cwd(), "src/components/LocationPreferences.tsx"), "utf8");

describe("initial nearby branches loading", () => {
  it("starts the first branch query immediately and keeps debounce for later changes", () => {
    expect(picker).toContain("branchQueryInitializedRef");
    expect(picker).toContain("if (!branchQueryInitializedRef.current)");
    expect(picker).toContain("setBranchQuery(nextQuery)");
    expect(picker).toContain("BRANCH_QUERY_DEBOUNCE_MS = 650");
    expect(picker).toContain("branchCountLabel");
    expect(picker).toContain("branchesLoading && branches.length > 0");
  });
});
