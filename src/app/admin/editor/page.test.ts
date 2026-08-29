import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("admin editor page", () => {
  it("defers to the unified Next.js /admin offers tab instead of SSR-ing the catalog", () => {
    const source = readFileSync(join(process.cwd(), "src/app/admin/editor/page.tsx"), "utf8");
    expect(source).toContain('redirect(`/admin/content?${next.toString()}`)');
    expect(source).not.toContain("loadAdminEditorData");
  });
});
