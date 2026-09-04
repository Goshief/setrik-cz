import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function sql(path: string): string {
  return readFileSync(new URL(`../../sql/${path}`, import.meta.url), "utf8");
}

describe("matching normalization migrations", () => {
  it("creates private normalization profiles for products and offers", () => {
    const migration = sql("20260904_create_matching_normalization_profiles.sql");
    expect(migration).toContain("create table if not exists public.product_normalization_profiles");
    expect(migration).toContain("create table if not exists public.offer_normalization_profiles");
    expect(migration).toContain("normalize_match_text");
    expect(migration).toContain("normalize_match_quantity");
    expect(migration).toContain("offers_raw_refresh_normalization_profile");
    expect(migration).toContain("products_refresh_normalization_profile");
    expect(migration).toMatch(/enable row level security/i);
    expect(migration).toMatch(/revoke all on public\.product_normalization_profiles from anon, authenticated/i);
  });

  it("reality hardening tolerates taxonomy aliases and flags strong mismatches", () => {
    const migration = sql("20260904_refine_matching_normalization_reality.sql");
    expect(migration).toContain("strong_category_mismatch");
    expect(migration).toContain("category_key not like 'mlecne%'");
    expect(migration).toContain("category_key not like 'ovoce%'");
    expect(migration).toContain("comparison_group_category_mismatch");
  });
});
