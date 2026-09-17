import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OFFERS_VISIBLE_COLUMN_LIST } from "@/lib/fetchOffersVisible";
import {
  loadPublicCategoryOffers,
  PUBLIC_CATEGORY_OFFER_LIMIT,
} from "@/lib/publicCategoryOffers";

type Result = { data: Record<string, unknown>[]; error: null };

class FakeQuery {
  constructor(
    private readonly result: Result,
    private readonly calls: string[],
  ) {}

  select(value: string) {
    this.calls.push(`select:${value}`);
    return this;
  }
  eq(column: string, value: unknown) {
    this.calls.push(`eq:${column}:${String(value)}`);
    return this;
  }
  order(column: string, options: { ascending: boolean }) {
    this.calls.push(`order:${column}:${options.ascending}`);
    return this;
  }
  limit(value: number) {
    this.calls.push(`limit:${value}`);
    return this;
  }
  then(resolve: (value: Result) => unknown, reject: (reason: unknown) => unknown) {
    return Promise.resolve(this.result).then(resolve, reject);
  }
}

function fakeClient(rows: Record<string, unknown>[], calls: string[]): SupabaseClient {
  return {
    from(table: string) {
      calls.push(`from:${table}`);
      return new FakeQuery({ data: rows, error: null }, calls);
    },
  } as unknown as SupabaseClient;
}

describe("loadPublicCategoryOffers", () => {
  it("reads a bounded active projection instead of paging select(*)", async () => {
    const calls: string[] = [];
    const client = fakeClient(
      [
        {
          id: "1",
          extracted_name: "Máslo 250 g",
          category: "mléčné",
          is_active_today: true,
          price_total: 39,
          valid_from: "2026-09-01",
          valid_to: "2026-09-20",
          review_status: "published",
        },
      ],
      calls,
    );

    await loadPublicCategoryOffers("mlecne_chlazene", "2026-09-17", undefined, client);

    expect(calls).toContain("from:offers_visible");
    expect(calls).toContain(
      `select:${[...OFFERS_VISIBLE_COLUMN_LIST, "subcategory"].join(",")}`,
    );
    expect(calls).not.toContain("select:*");
    expect(calls).toContain("eq:is_active_today:true");
    expect(calls).toContain(`limit:${PUBLIC_CATEGORY_OFFER_LIMIT}`);
    expect(calls.filter((call) => call.startsWith("from:"))).toHaveLength(1);
  });
});
