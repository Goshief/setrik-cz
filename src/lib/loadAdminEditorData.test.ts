import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { emptyAdminEditorData } from "@/lib/loadAdminEditorData";

describe("admin page data guard", () => {
  it("has an empty editor payload when the catalog cannot be loaded", () => {
    expect(emptyAdminEditorData().realItems).toEqual([]);
  });

  it("keeps the admin catalog bounded and catches a failed load", () => {
    const loader = fs.readFileSync(path.join(process.cwd(), "src/lib/loadAdminEditorData.ts"), "utf8");
    const page = fs.readFileSync(path.join(process.cwd(), "src/app/admin/page.tsx"), "utf8");
    expect(loader).toContain("rowLimit: 120");
    expect(page).toContain("loadAdminEditorData().catch");
    expect(page).toContain("emptyAdminEditorData()");
  });
});
