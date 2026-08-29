import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeAuditRow } from "./dataQueries";

describe("admin data query boundaries", () => {
  it("redacts legacy audit values again before returning them", () => {
    const row = normalizeAuditRow({
      id: 1,
      created_at: "2026-08-28T00:00:00Z",
      details: {
        action: "update",
        before: { access_token: "raw-token", title: "Old" },
        after: { nested: { password: "raw-password" }, title: "New" },
      },
    });

    expect(row.before).toEqual({ access_token: "[REDACTED]", title: "Old" });
    expect(row.after).toEqual({
      nested: { password: "[REDACTED]" },
      title: "New",
    });
    expect(JSON.stringify(row)).not.toContain("raw-token");
    expect(JSON.stringify(row)).not.toContain("raw-password");
  });

  it("keeps catalog aggregates exact, bounded, and server-role only", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "sql/042_admin_catalog_aggregates.sql"),
      "utf8",
    );
    expect(sql).toContain("group by btrim(o.category)");
    expect(sql).toContain("group by btrim(o.product_family_key)");
    expect(sql).toContain("limit greatest(1, least(coalesce(p_limit, 25), 50))");
    expect(sql).toContain("from public, anon, authenticated");
    expect(sql).toContain("to service_role");
    expect(sql).not.toMatch(/drop\s+(?:table|view)/i);
  });
});
