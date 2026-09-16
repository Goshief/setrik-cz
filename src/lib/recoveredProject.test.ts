import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RECOVERED_SUPABASE_URL } from "@/lib/recoveredProject";
import { getSupabaseUrlFromEnv } from "@/lib/supabaseEnv";

const sql = readFileSync(
  new URL("../../sql/20260916_recovery_catalog_seed.sql", import.meta.url),
  "utf8",
);

describe("recovered Setrik Clean target", () => {
  it("defaults public env to the live recovered project, not the dead 522 host", () => {
    const previous = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const previousUrl = process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    try {
      expect(RECOVERED_SUPABASE_URL).toContain("hghbllmoecgjltzyfljk");
      expect(getSupabaseUrlFromEnv()).toBe(RECOVERED_SUPABASE_URL);
      expect(getSupabaseUrlFromEnv()).not.toContain("qeemacnpokbklmmyidet");
    } finally {
      if (previous == null) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = previous;
      if (previousUrl == null) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = previousUrl;
    }
  });

  it("keeps a SQL seed that can be applied in the SQL editor", () => {
    expect(sql).toMatch(/lidl-vyskov-brnenska-471-11/);
    expect(sql).toMatch(/get_active_leaflet_documents/);
    expect(sql).toMatch(/grant select on public\.leaflet_documents/i);
    expect(sql).toMatch(/recovery-lidl-2026-09-15/);
  });
});
