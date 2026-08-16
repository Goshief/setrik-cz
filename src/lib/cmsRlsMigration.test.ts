import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  resolve(process.cwd(), "sql/037_cms_public_content_hardening.sql"),
  "utf8",
);

describe("CMS public content hardening migration", () => {
  it("removes broad grants and exposes a security-invoker published projection", () => {
    expect(migration).toContain(
      "revoke all on table public.content_entries from anon, authenticated",
    );
    expect(migration).toContain("using (published_at is not null)");
    expect(migration).toContain("with (security_invoker = true)");
  });

  it("does not project private CMS values from the public view", () => {
    const viewDefinition = migration.split("create view public.content_entries_public")[1] ?? "";
    expect(viewDefinition).not.toContain("draft_value");
    expect(viewDefinition).not.toContain("admin_override_value");
    expect(viewDefinition).not.toContain("updated_by");
    expect(viewDefinition).not.toContain("published_by");
  });
});
