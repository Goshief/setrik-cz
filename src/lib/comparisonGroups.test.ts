import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  canUseComparisonGroupForSubstitution,
  type ComparisonGroupPolicy,
} from "@/lib/comparisonGroups";

function group(overrides: Partial<ComparisonGroupPolicy> = {}): ComparisonGroupPolicy {
  return {
    groupKey: "mlecne|maslo|kg",
    isSafeForSubstitution: true,
    reviewStatus: "auto",
    isActive: true,
    ...overrides,
  };
}

describe("comparison group policy", () => {
  it("povolí jen aktivní bezpečnou skupinu v auto nebo approved stavu", () => {
    expect(canUseComparisonGroupForSubstitution(group())).toBe(true);
    expect(
      canUseComparisonGroupForSubstitution(group({ reviewStatus: "approved" })),
    ).toBe(true);
    expect(
      canUseComparisonGroupForSubstitution(group({ reviewStatus: "review" })),
    ).toBe(false);
    expect(
      canUseComparisonGroupForSubstitution(
        group({ isSafeForSubstitution: false, reviewStatus: "approved" }),
      ),
    ).toBe(false);
    expect(canUseComparisonGroupForSubstitution(group({ isActive: false }))).toBe(
      false,
    );
    expect(canUseComparisonGroupForSubstitution(null)).toBe(false);
  });

  it("migration oddělí canonical product od širší comparison group a je fail-safe", () => {
    const migration = readFileSync(
      new URL("../../sql/20260904_create_comparison_groups_registry.sql", import.meta.url),
      "utf8",
    );
    expect(migration).toContain("create table if not exists public.comparison_groups");
    expect(migration).toContain("is_safe_for_substitution boolean not null default false");
    expect(migration).toContain("review_status text not null default 'review'");
    expect(migration).toContain("add column if not exists comparison_group_id uuid");
    expect(migration).toContain("references public.comparison_groups(id)");
    expect(migration).toContain("ensure_product_comparison_group");
    expect(migration).toMatch(/enable row level security/i);
    expect(migration).toMatch(
      /grant select on public\.comparison_groups to anon, authenticated/i,
    );
  });
});
