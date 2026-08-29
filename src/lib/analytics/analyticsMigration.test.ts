import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("analytics migration security contract", () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), "sql/041_product_analytics.sql"),
    "utf8",
  );

  it("is additive, RLS-enabled, and service-role only", () => {
    expect(sql).toContain("create table if not exists public.analytics_events");
    expect(sql).toContain("create table if not exists public.analytics_sessions");
    expect(sql).toContain("create unique index if not exists idx_analytics_events_event_id");
    expect(sql).toContain("alter table public.analytics_events enable row level security");
    expect(sql).toContain(
      "revoke all on table public.analytics_events from public, anon, authenticated",
    );
    expect(sql).toContain(
      "grant all on table public.analytics_events to service_role",
    );
    expect(sql).not.toMatch(/grant\s+select.+\b(?:anon|authenticated)\b/i);
    expect(sql).not.toMatch(/drop\s+table/i);
  });

  it("keeps analytics RPCs inaccessible to browser roles", () => {
    expect(sql).toContain(
      "revoke all on function public.analytics_event_counts",
    );
    expect(sql).toContain(
      "revoke all on function public.analytics_session_counts",
    );
    expect(sql).toContain(
      "revoke all on function public.analytics_search_totals",
    );
    expect(sql).toContain("to service_role;");
  });
});
